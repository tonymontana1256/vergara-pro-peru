/* Exportación de reportes a CSV (compatible con Excel: UTF-8 con BOM). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  function cell(v) {
    const s = String(v ?? '');
    return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  services.exporter = {
    toCSV(rows) {
      return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
    },

    ordersCSV(orders) {
      const store = VIL.store;
      const ui = VIL.ui;
      const header = ['Pedido', 'Fecha', 'Cliente', 'Distrito', 'Productos', 'Unidades', 'Total (S/)', 'Estado', 'Riesgo IA'];
      const rows = orders.map((o) => {
        const c = store.customer(o.customerId);
        return [
          o.id,
          ui.dateTime(o.createdAt),
          c.name,
          c.district,
          VIL.services.orders.summary(o),
          VIL.services.orders.units(o),
          o.total.toFixed(2),
          ui.orderStatus[o.status].label,
          o.risk || '',
        ];
      });
      return this.toCSV([header, ...rows]);
    },

    download(filename, text) {
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
})();
