/* Inventario: estado del stock, punto de reorden, EOQ, movimientos por código de barras y reposición. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  const guard = (perm) => VIL.services.auth && VIL.services.auth.require(perm);

  const inventory = {
    /** Estado para el almacén: OK / Atención / Reordenar / Agotado. */
    status(p) {
      const { attentionRate } = VIL.data.params;
      if (p.stock <= 0) return { key: 'agotado', label: 'Agotado', tone: 'danger' };
      if (p.stock <= p.reorderPoint) return { key: 'reordenar', label: 'Reordenar', tone: 'danger' };
      if (p.stock <= p.reorderPoint * attentionRate) return { key: 'atencion', label: 'Atención', tone: 'warn' };
      return { key: 'ok', label: 'OK', tone: 'ok' };
    },

    /** Disponibilidad que ve el cliente (sin exponer datos internos). */
    availability(p) {
      if (p.stock <= 0) return { key: 'agotado', label: 'Agotado', tone: 'danger' };
      if (p.stock <= p.reorderPoint) return { key: 'bajo', label: 'Stock bajo', tone: 'warn' };
      return { key: 'ok', label: 'Disponible', tone: 'ok' };
    },

    /** EOQ = √(2·D·S / H). D = demanda anual estimada por la IA. */
    eoq(productId) {
      const p = VIL.store.product(productId);
      const { orderCost, holdingRate } = VIL.data.params;
      const D = (VIL.services.forecast.demand30(productId) * 365) / 30;
      const H = p.cost * holdingRate;
      return Math.max(1, Math.round(Math.sqrt((2 * D * orderCost) / H)));
    },

    alerts() {
      return VIL.store.products().filter((p) => p.stock <= p.reorderPoint);
    },

    isValidEAN13(code) {
      if (!/^\d{13}$/.test(code)) return false;
      return VIL.data.ean13(code.slice(0, 12)) === code;
    },

    findByBarcode(code) {
      const clean = String(code || '').trim();
      return VIL.store.products().find((p) => p.barcode === clean) || null;
    },

    /** Registra un movimiento de stock. qty > 0 entrada, qty < 0 salida. */
    move(productId, qty, reason, ref = null) {
      const store = VIL.store;
      qty = Math.trunc(Number(qty));
      if (!qty) throw new Error('La cantidad debe ser distinta de cero.');
      const current = store.state.stock[productId];
      if (current === undefined) throw new Error('Producto no encontrado.');
      if (current + qty < 0) throw new Error(`Stock insuficiente: hay ${current} unidades.`);
      store.state.stock[productId] = current + qty;
      const m = { id: store.nextId('movement'), productId, qty, reason, ref, at: Date.now(), balance: current + qty };
      store.state.movements.push(m);
      VIL.services.forecast.invalidate(productId);
      return m;
    },

    /** Movimiento a partir de un código de barras (lector USB o escritura manual). */
    scan(code, qty) {
      guard('almacen.mover');
      const p = this.findByBarcode(code);
      if (!p) throw new Error('Código de barras no registrado.');
      const reason = qty > 0 ? 'Entrada por escaneo' : 'Salida por escaneo';
      const m = this.move(p.id, qty, reason);
      VIL.store.commit();
      return { product: VIL.store.product(p.id), movement: m };
    },

    /** Genera la reposición (EOQ) de todos los productos en o bajo el punto de reorden. */
    replenish(productIds) {
      guard('almacen.reponer');
      const ids = productIds || this.alerts().map((p) => p.id);
      if (!ids.length) return [];
      const po = 'OC-' + String(VIL.store.nextId('po')).padStart(4, '0');
      const result = ids.map((id) => {
        const qty = this.eoq(id);
        this.move(id, qty, `Reposición EOQ (${po})`, po);
        return { productId: id, qty, po };
      });
      VIL.store.commit();
      return result;
    },

    movements(limit = 50) {
      return VIL.store.state.movements.slice().sort((a, b) => b.at - a.at || b.id - a.id).slice(0, limit);
    },
  };

  services.inventory = inventory;
})();
