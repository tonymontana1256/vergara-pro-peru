/* Carrito de compras y catálogo de la tienda (más vendidos, comprar de nuevo, fecha de entrega). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  const cart = {
    get raw() {
      return VIL.store.state.cart;
    },
    qty(pid) {
      return this.raw[pid] || 0;
    },
    /** Fija la cantidad respetando el stock disponible. Devuelve la cantidad final. */
    set(pid, qty) {
      const p = VIL.store.product(pid);
      if (!p) return 0;
      const v = Math.max(0, Math.min(p.stock, Math.trunc(Number(qty) || 0)));
      if (v > 0) this.raw[pid] = v;
      else delete this.raw[pid];
      return v;
    },
    add(pid, n = 1) {
      return this.set(pid, this.qty(pid) + n);
    },
    remove(pid) {
      delete this.raw[pid];
    },
    clear() {
      Object.keys(this.raw).forEach((k) => delete this.raw[k]);
    },
    items() {
      return Object.entries(this.raw)
        .filter(([, q]) => q > 0)
        .map(([productId, qty]) => ({ productId, qty, product: VIL.store.product(productId) }))
        .filter((it) => it.product);
    },
    count() {
      return this.items().reduce((s, it) => s + it.qty, 0);
    },
    total() {
      return this.items().reduce((s, it) => s + it.qty * it.product.price, 0);
    },
  };

  const catalog = {
    /** Unidades vendidas en las últimas 4 semanas completas del histórico. */
    soldLastMonth(pid) {
      const w = VIL.store.history.weekly[pid];
      return w.slice(-5, -1).reduce((s, v) => s + v, 0);
    },

    bestSellers(limit = 16) {
      return VIL.store
        .products()
        .map((p) => ({ p, sold: this.soldLastMonth(p.id) }))
        .sort((a, b) => b.sold - a.sold)
        .slice(0, limit)
        .map((r) => r.p);
    },

    /** Producto n.º 1 en ventas de cada categoría. */
    topByCategory() {
      const best = {};
      VIL.store.products().forEach((p) => {
        const sold = this.soldLastMonth(p.id);
        if (!best[p.category] || sold > best[p.category].sold) best[p.category] = { id: p.id, sold };
      });
      return Object.fromEntries(Object.entries(best).map(([cat, b]) => [b.id, cat]));
    },

    /** "Comprar de nuevo": productos que el cliente pide con más frecuencia. */
    usualFor(customerId, limit = 4) {
      if (!customerId) return [];
      const count = {};
      const orders = VIL.store.history.orders
        .filter((o) => o.customerId === customerId)
        .concat(VIL.store.state.orders.filter((o) => o.customerId === customerId));
      orders.forEach((o) => new Set(o.items.map((it) => it.productId)).forEach((id) => (count[id] = (count[id] || 0) + 1)));
      return Object.entries(count)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([id]) => VIL.store.product(id));
    },

    /** Recomendaciones de la IA para un cliente: complementarios de su canasta habitual que aún no compra. */
    recommendedFor(customerId, limit = 6) {
      const usual = this.usualFor(customerId, 6).map((p) => p.id);
      if (!usual.length) return [];
      const recs = services.orders.recommendations(usual, limit + 6).map((r) => r.product);
      const fill = this.bestSellers().filter((p) => !usual.includes(p.id) && !recs.some((r) => r.id === p.id));
      return recs.concat(fill).slice(0, limit);
    },

    related(pid, limit = 6) {
      const p = VIL.store.product(pid);
      const recs = services.orders.recommendations([pid], limit).map((r) => r.product);
      const same = VIL.store.products().filter((q) => q.category === p.category && q.id !== pid && !recs.some((r) => r.id === q.id));
      return recs.concat(same).slice(0, limit);
    },

    /** Fecha estimada de entrega: día siguiente (o subsiguiente si se pide después del corte); domingo no se reparte. */
    deliveryDate(ts = Date.now()) {
      const d = new Date(ts);
      const days = d.getHours() < VIL.data.params.cutoffHour ? 1 : 2;
      d.setDate(d.getDate() + days);
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      d.setHours(12, 0, 0, 0);
      return d;
    },
  };

  services.cart = cart;
  services.catalog = catalog;
})();
