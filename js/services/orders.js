/* Pedidos: validación de stock, confirmación, preparación, entrega y reportes de ventas. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  const guard = (perm) => VIL.services.auth && VIL.services.auth.require(perm);

  const orders = {
    /** Regla de negocio: no se confirma un pedido que supere el stock disponible. */
    validate(items) {
      const store = VIL.store;
      const errors = [];
      const lines = items.filter((it) => it.qty > 0);
      if (!lines.length) errors.push({ message: 'Agregue al menos un producto al pedido.' });
      lines.forEach((it) => {
        const p = store.product(it.productId);
        if (!p) errors.push({ productId: it.productId, message: 'Producto no encontrado.' });
        else if (!Number.isInteger(it.qty)) errors.push({ productId: p.id, message: `Cantidad inválida para ${p.name}.` });
        else if (it.qty > p.stock) {
          const alt = this.alternative(p);
          errors.push({
            productId: p.id,
            message: `Stock insuficiente de ${p.name}: pidió ${it.qty}, hay ${p.stock}.${alt ? ` Alternativa: ${alt.name} (${alt.stock} und).` : ''}`,
            alternative: alt,
          });
        }
      });
      return { ok: errors.length === 0, errors };
    },

    /** Producto alternativo con stock de la misma categoría (flujo: "notifica faltante y sugiere alternativa"). */
    alternative(p) {
      return (
        VIL.store
          .products()
          .filter((q) => q.id !== p.id && q.category === p.category && q.stock > q.reorderPoint)
          .sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price))[0] || null
      );
    },

    create(customerId, items, createdBy) {
      const store = VIL.store;
      const inv = VIL.services.inventory;
      guard('tienda.comprar');
      if (!store.customer(customerId)) throw new Error('Seleccione un cliente.');
      const auth = VIL.services.auth;
      if (auth && auth.enforce && store.state.session.role === 'cliente' && customerId !== store.state.session.clientId) {
        throw new Error('Un cliente solo puede registrar pedidos para su propia bodega.');
      }
      // se agrupan líneas repetidas del mismo producto antes de validar el stock
      const merged = {};
      items.filter((it) => it.qty > 0).forEach((it) => (merged[it.productId] = (merged[it.productId] || 0) + Math.trunc(it.qty)));
      const lines = Object.entries(merged).map(([productId, qty]) => ({ productId, qty }));
      const check = this.validate(lines);
      if (!check.ok) {
        const err = new Error(check.errors.map((e) => e.message).join(' '));
        err.errors = check.errors;
        throw err;
      }
      const id = store.nextId('order');
      const before = Object.fromEntries(lines.map((l) => [l.productId, store.state.stock[l.productId]]));
      const order = {
        id,
        customerId,
        items: lines.map((l) => ({ ...l, price: store.product(l.productId).price })),
        status: 'pendiente',
        createdAt: Date.now(),
        createdBy,
        preparedAt: null,
        deliveredAt: null,
        delivery: null,
      };
      order.total = store.round2(order.items.reduce((s, it) => s + it.qty * it.price, 0));
      // descuenta el inventario al confirmar
      order.items.forEach((it) => inv.move(it.productId, -it.qty, `Venta pedido #${id}`, id));
      order.risk = VIL.services.analytics.classify(order);
      store.state.orders.push(order);
      VIL.services.notifications.push(customerId, id, `Pedido #${id} confirmado (${VIL.ui.money(order.total)}). Entrega estimada: ${this.eta(order.createdAt).replace(/\.$/, '')}.`);
      VIL.services.analytics.invalidate('anomalies');

      // productos que cruzaron el punto de reorden con este pedido
      const crossed = order.items
        .map((it) => store.product(it.productId))
        .filter((p) => p.stock <= p.reorderPoint && before[p.id] > p.reorderPoint);
      store.commit();
      return { order, crossed };
    },

    eta(ts) {
      if (VIL.services.catalog) return VIL.ui.deliveryText(VIL.services.catalog.deliveryDate(ts));
      return new Date(ts).getHours() < VIL.data.params.cutoffHour ? 'mañana' : 'pasado mañana';
    },

    prepare(id) {
      guard('almacen.picking');
      const o = VIL.store.order(id);
      if (!o) throw new Error('Pedido no encontrado.');
      if (o.status !== 'pendiente') throw new Error(`El pedido #${id} ya está ${VIL.ui.orderStatus[o.status].label.toLowerCase()}.`);
      o.status = 'listo';
      o.preparedAt = Date.now();
      VIL.services.notifications.push(o.customerId, o.id, `Pedido #${o.id} preparado. Saldrá en la próxima ruta de reparto.`);
      VIL.store.commit();
      return o;
    },

    /** Regla: una entrega solo se confirma con firma digital y foto. */
    deliver(id, { receiver, signature, photo }) {
      guard('reparto.entregar');
      const o = VIL.store.order(id);
      if (!o) throw new Error('Pedido no encontrado.');
      if (o.status !== 'listo') throw new Error(`El pedido #${id} no está listo para entregar.`);
      const missing = [];
      if (!receiver || !receiver.trim()) missing.push('el nombre de quien recibe');
      if (!signature) missing.push('la firma');
      if (!photo) missing.push('la foto de entrega');
      if (missing.length) throw new Error(`Falta ${missing.join(', ')}.`);
      o.status = 'entregado';
      o.deliveredAt = Date.now();
      o.delivery = { receiver: receiver.trim(), signature, photo };
      VIL.services.notifications.push(o.customerId, o.id, `Pedido #${o.id} entregado a ${receiver.trim()}. ¡Gracias por su compra!`);
      VIL.store.commit();
      return o;
    },

    list({ status = 'todos', customerId = null, q = '' } = {}) {
      const store = VIL.store;
      const needle = normalize(q);
      return store.state.orders
        .filter((o) => status === 'todos' || o.status === status)
        .filter((o) => !customerId || o.customerId === customerId)
        .filter((o) => !needle || normalize(`#${o.id} ${store.customer(o.customerId).name}`).includes(needle))
        .sort((a, b) => b.createdAt - a.createdAt);
    },

    units(o) {
      return o.items.reduce((s, it) => s + it.qty, 0);
    },

    summary(o) {
      return o.items.map((it) => `${it.qty}× ${VIL.store.product(it.productId).name}`).join(', ');
    },

    salesByCustomer() {
      const store = VIL.store;
      const totals = {};
      store.state.orders.forEach((o) => {
        totals[o.customerId] = totals[o.customerId] || { customer: store.customer(o.customerId), total: 0, orders: 0 };
        totals[o.customerId].total += o.total;
        totals[o.customerId].orders++;
      });
      return Object.values(totals).sort((a, b) => b.total - a.total);
    },

    salesByProduct() {
      const units = {};
      VIL.store.state.orders.forEach((o) => o.items.forEach((it) => (units[it.productId] = (units[it.productId] || 0) + it.qty)));
      return VIL.store
        .products()
        .map((p) => ({ product: p, units: units[p.id] || 0 }))
        .sort((a, b) => b.units - a.units);
    },

    /** Productos complementarios: co-ocurrencia en el histórico de pedidos (lift). */
    recommendations(productIds, limit = 3) {
      const hist = VIL.store.history.orders;
      const inCart = new Set(productIds);
      if (!inCart.size) return [];
      const n = hist.length;
      const freq = {};
      const co = {};
      let base = 0;
      hist.forEach((o) => {
        const ids = new Set(o.items.map((it) => it.productId));
        ids.forEach((id) => (freq[id] = (freq[id] || 0) + 1));
        if ([...inCart].some((id) => ids.has(id))) {
          base++;
          ids.forEach((id) => (co[id] = (co[id] || 0) + 1));
        }
      });
      return Object.keys(co)
        .filter((id) => !inCart.has(id) && VIL.store.state.stock[id] > 0)
        .map((id) => ({ product: VIL.store.product(id), confidence: co[id] / base, lift: co[id] / base / (freq[id] / n) }))
        .filter((r) => r.lift > 1)
        .sort((a, b) => b.lift - a.lift || b.confidence - a.confidence)
        .slice(0, limit);
    },

    kpis() {
      const all = VIL.store.state.orders;
      const delivered = all.filter((o) => o.status === 'entregado');
      const prepared = all.filter((o) => o.preparedAt);
      const attention = prepared.length
        ? prepared.reduce((s, o) => s + (o.preparedAt - o.createdAt) / 60000, 0) / prepared.length
        : null;
      const route = VIL.services.routes.plan();
      return {
        orders: all.length,
        sales: all.reduce((s, o) => s + o.total, 0),
        deliveredPct: all.length ? delivered.length / all.length : 0,
        attentionMin: attention,
        distributionCost: route.cost,
        routeKm: route.distance,
        atRisk: VIL.services.inventory.alerts().length,
      };
    },
  };

  function normalize(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  }

  orders.normalize = normalize;
  services.orders = orders;
})();
