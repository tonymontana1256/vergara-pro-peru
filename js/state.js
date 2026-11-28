/* Estado de la aplicación.
 * - Lo que cambia durante el uso (stock, pedidos, movimientos, notificaciones, sesión) se guarda en el navegador.
 * - El histórico de 12 meses se regenera de forma determinista al cargar (no ocupa almacenamiento).
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const KEY = 'vergara-il:state';
  const VERSION = 4;
  const MIN = 60000;

  const listeners = new Set();

  const store = {
    state: null,
    history: null,

    init(now = Date.now()) {
      this.history = VIL.data.buildHistory(now);
      const saved = VIL.services.storage.get(KEY);
      this.state = saved && saved.version === VERSION ? saved : this.seed(now);
      this._index();
      // los pedidos iniciales también reciben la clasificación de riesgo de la IA
      if (VIL.services.analytics) this.state.orders.forEach((o) => !o.risk && (o.risk = VIL.services.analytics.classify(o)));
      return this;
    },

    /** Estado inicial de la demostración. */
    seed(now = Date.now()) {
      const { products, seedOrders, seedMovements } = VIL.data;
      const state = {
        version: VERSION,
        createdAt: now,
        session: { user: null, role: null, clientId: null, loginAt: null, lastActive: null },
        security: { failures: {}, accounts: {}, audit: [] },
        gps: null,
        stock: Object.fromEntries(products.map((p) => [p.id, p.stock])),
        orders: [],
        movements: [],
        notifications: [],
        cart: {},
        chat: {},
        seq: { order: 0, movement: 0, notification: 0, po: 0 },
      };

      // Eventos de stock del día (ventas y entradas), en orden cronológico
      const events = [];
      seedOrders.forEach((s) => {
        const id = ++state.seq.order;
        const createdAt = now - s.minAgo * MIN;
        const items = s.items.map(([productId, qty]) => ({
          productId,
          qty,
          price: products.find((p) => p.id === productId).price,
        }));
        const order = {
          id,
          customerId: s.customer,
          items,
          total: round2(items.reduce((t, it) => t + it.qty * it.price, 0)),
          status: s.status,
          createdAt,
          createdBy: 'ventas',
          preparedAt: s.prepMin ? createdAt + s.prepMin * MIN : null,
          deliveredAt: s.deliverMinAgo ? now - s.deliverMinAgo * MIN : null,
          delivery: s.receiver ? { receiver: s.receiver, signature: null, photo: null } : null,
        };
        state.orders.push(order);
        items.forEach((it) =>
          events.push({ at: createdAt, productId: it.productId, qty: -it.qty, reason: `Venta pedido #${id}`, ref: id })
        );
      });
      seedMovements.forEach((m) =>
        events.push({ at: now - m.minAgo * MIN, productId: m.product, qty: m.qty, reason: m.reason, ref: null })
      );
      events.sort((a, b) => a.at - b.at);

      // stock inicial = stock final − suma de movimientos; luego se reproduce para obtener los saldos
      const running = { ...state.stock };
      events.forEach((e) => (running[e.productId] -= e.qty));
      events.forEach((e) => {
        running[e.productId] += e.qty;
        state.movements.push({ id: ++state.seq.movement, ...e, balance: running[e.productId] });
      });

      // Notificaciones históricas de los pedidos semilla
      state.orders.forEach((o) => {
        const push = (at, text) =>
          state.notifications.push({ id: ++state.seq.notification, customerId: o.customerId, orderId: o.id, text, at, read: true });
        push(o.createdAt, `Pedido #${o.id} confirmado (${VIL.ui ? VIL.ui.money(o.total) : o.total}). Entrega estimada: mañana.`);
        if (o.preparedAt) push(o.preparedAt, `Pedido #${o.id} preparado. Saldrá en la próxima ruta de reparto.`);
        if (o.deliveredAt) push(o.deliveredAt, `Pedido #${o.id} entregado. ¡Gracias por su compra!`);
      });
      return state;
    },

    _index() {
      this.productById = Object.fromEntries(VIL.data.products.map((p) => [p.id, p]));
      this.customerById = Object.fromEntries(VIL.data.customers.map((c) => [c.id, c]));
    },

    save() {
      VIL.services.storage.set(KEY, this.state);
    },

    reset() {
      const prev = this.state;
      this.state = this.seed(Date.now());
      // se conserva la sesión solo si la cuenta sigue existiendo en los datos iniciales
      if (prev && prev.session.user && VIL.data.accounts.some((a) => a.user === prev.session.user)) {
        this.state.session = prev.session;
        this.state.security.audit = prev.security ? prev.security.audit : [];
      }
      if (VIL.services.forecast) VIL.services.forecast.invalidate();
      if (VIL.services.analytics) VIL.services.analytics.invalidate();
      this.commit();
    },

    /** Guarda y avisa a la interfaz que el estado cambió. */
    commit() {
      this.save();
      listeners.forEach((fn) => fn());
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    nextId(kind) {
      this.state.seq[kind] = (this.state.seq[kind] || 0) + 1;
      return this.state.seq[kind];
    },

    product(id) {
      const p = this.productById[id];
      return p ? { ...p, stock: this.state.stock[id] } : null;
    },

    products() {
      return VIL.data.products.map((p) => ({ ...p, stock: this.state.stock[p.id] }));
    },

    customer(id) {
      return this.customerById[id] || null;
    },

    order(id) {
      return this.state.orders.find((o) => o.id === Number(id)) || null;
    },
  };

  function round2(v) {
    return Math.round(v * 100) / 100;
  }

  store.round2 = round2;
  VIL.store = store;
})();
