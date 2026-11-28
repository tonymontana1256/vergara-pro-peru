/* Reportes: Excel de ventas (4 hojas con fórmulas) y factura electrónica (representación impresa).
 * Los precios incluyen IGV (18 %). Los costos y márgenes solo aparecen si la cuenta tiene el permiso "costos.ver".
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  const IGV = 0.18;
  const r2 = (v) => Math.round(v * 100) / 100;

  /* ---------- Monto en letras (comprobantes peruanos) ---------- */
  const UNI = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const ESP = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
  const DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  function under100(n) {
    if (n < 10) return UNI[n];
    if (n < 30) return ESP[n - 10];
    return DEC[Math.floor(n / 10)] + (n % 10 ? ` Y ${UNI[n % 10]}` : '');
  }
  function under1000(n) {
    if (n === 100) return 'CIEN';
    const c = Math.floor(n / 100);
    const r = n % 100;
    return [c ? CEN[c] : '', r ? under100(r) : ''].filter(Boolean).join(' ');
  }
  function apocope(s) {
    return s.replace(/VEINTIUNO$/, 'VEINTIÚN').replace(/UNO$/, 'UN');
  }
  function words(n) {
    if (n === 0) return 'CERO';
    const mill = Math.floor(n / 1e6);
    const miles = Math.floor((n % 1e6) / 1000);
    const resto = n % 1000;
    const out = [];
    if (mill) out.push(mill === 1 ? 'UN MILLÓN' : `${apocope(words(mill))} MILLONES`);
    if (miles) out.push(miles === 1 ? 'MIL' : `${apocope(under1000(miles))} MIL`);
    if (resto) out.push(under1000(resto));
    return out.join(' ');
  }

  const reports = {
    IGV,

    amountInWords(total) {
      const cents = Math.round(total * 100);
      return `${words(Math.floor(cents / 100))} CON ${String(cents % 100).padStart(2, '0')}/100 SOLES`;
    },

    /** Separa un precio con IGV en base imponible e IGV. */
    split(total) {
      const base = r2(total / (1 + IGV));
      return { base, igv: r2(total - base), total: r2(total) };
    },

    invoiceNumber(order) {
      return `F001-${String(order.id).padStart(8, '0')}`;
    },

    orderCost(order) {
      return r2(order.items.reduce((s, it) => s + it.qty * VIL.store.product(it.productId).cost, 0));
    },

    /** Datos de la factura de un pedido. */
    invoice(order) {
      const store = VIL.store;
      const c = store.customer(order.customerId);
      const lines = order.items.map((it) => {
        const p = store.product(it.productId);
        const amount = r2(it.qty * it.price);
        return {
          qty: it.qty,
          unit: 'NIU',
          code: p.barcode,
          description: `${p.brand ? `${p.brand} · ` : ''}${p.name}`,
          unitValue: r2(it.price / (1 + IGV)),
          unitPrice: it.price,
          amount,
        };
      });
      const t = this.split(order.total);
      return {
        number: this.invoiceNumber(order),
        issuedAt: order.createdAt,
        dueAt: order.createdAt + 15 * 86400000,
        issuer: VIL.data.company,
        customer: { name: c.name, district: c.district, doc: VIL.data.customerRuc(c) },
        orderId: order.id,
        status: order.status,
        lines,
        base: t.base,
        igv: t.igv,
        total: t.total,
        words: this.amountInWords(order.total),
      };
    },

    /** Libro de Excel con Resumen, Pedidos, Detalle y Por producto. */
    salesWorkbook({ orders, filterLabel = 'Todos los pedidos', includeCosts = false, userName = '' }) {
      const store = VIL.store;
      const ui = VIL.ui;
      const seg = (cid) => {
        try {
          return services.analytics.segmentOf(cid) || '';
        } catch (e) {
          return '';
        }
      };
      const status = (o) => ui.orderStatus[o.status].label;
      const list = orders.slice().sort((a, b) => a.id - b.id);
      const stamp = `Generado el ${ui.dateTime(Date.now())}${userName ? ` por ${userName}` : ''} · Filtro: ${filterLabel} · Precios incluyen IGV (18 %)`;
      const title = (t, width) => ({ rows: [[{ v: t, s: 'title' }], [{ v: stamp, s: 'subtitle' }], []], merges: [`A1:${xl(width - 1)}1`, `A2:${xl(width - 1)}2`] });
      function xl(i) {
        return services.xlsx.colName(i);
      }

      /* Hoja Pedidos */
      const pedHead = ['N.º pedido', 'Fecha', 'Cliente', 'Distrito', 'Segmento IA', 'Estado', 'Riesgo IA', 'Unidades', 'Op. gravada', 'IGV (18 %)', 'Total', 'Comprobante', 'Entregado a', 'Fecha de entrega'];
      if (includeCosts) pedHead.push('Costo', 'Margen', '% margen');
      const p1 = title('Pedidos — Distribuidora Vergara S.A.C.', pedHead.length);
      const pedRows = [...p1.rows, pedHead.map((h) => ({ v: h, s: 'header' }))];
      const first = pedRows.length + 1;
      list.forEach((o, i) => {
        const r = first + i;
        const c = store.customer(o.customerId);
        const t = this.split(o.total);
        const row = [
          { v: o.id, s: 'int' },
          { v: o.createdAt, date: true },
          c.name,
          c.district,
          seg(o.customerId),
          { v: status(o), s: o.status === 'entregado' ? 'good' : o.status === 'listo' ? 'text' : 'warn' },
          { v: o.risk || '', s: o.risk === 'Alto' ? 'bad' : o.risk === 'Medio' ? 'warn' : 'good' },
          { v: services.orders.units(o), s: 'int' },
          { v: t.base, s: 'money', f: `ROUND(K${r}/1.18,2)` },
          { v: t.igv, s: 'money', f: `K${r}-I${r}` },
          { v: o.total, s: 'money' },
          this.invoiceNumber(o),
          o.delivery ? o.delivery.receiver : '',
          o.deliveredAt ? { v: o.deliveredAt, date: true } : '',
        ];
        if (includeCosts) {
          const cost = this.orderCost(o);
          const m = r2(t.base - cost);
          row.push({ v: cost, s: 'money' }, { v: m, s: 'money', f: `I${r}-O${r}` }, { v: t.base ? m / t.base : 0, s: 'pct', f: `IF(I${r}=0,0,P${r}/I${r})` });
        }
        pedRows.push(row);
      });
      const last = first + list.length - 1;
      const totalRow = [{ v: 'TOTAL (filas visibles)', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }];
      const sum = (col, style, val) => ({ v: val, s: style, f: `SUBTOTAL(109,${col}${first}:${col}${last})` });
      const tot = list.reduce((a, o) => a + o.total, 0);
      // totales coherentes con las fórmulas (suma de valores redondeados por fila)
      const baseSum = r2(list.reduce((a, o) => a + this.split(o.total).base, 0));
      const igvSum = r2(list.reduce((a, o) => a + this.split(o.total).igv, 0));
      const costSum = r2(list.reduce((a, o) => a + this.orderCost(o), 0));
      const marginSum = r2(list.reduce((a, o) => a + r2(this.split(o.total).base - this.orderCost(o)), 0));
      totalRow.push(sum('H', 'totalInt', list.reduce((a, o) => a + services.orders.units(o), 0)), sum('I', 'totalMoney', baseSum), sum('J', 'totalMoney', igvSum), sum('K', 'totalMoney', r2(tot)), { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' });
      if (includeCosts) {
        totalRow.push(sum('O', 'totalMoney', costSum), sum('P', 'totalMoney', marginSum), { v: baseSum ? marginSum / baseSum : 0, s: 'totalPct', f: `IF(I${last + 1}=0,0,P${last + 1}/I${last + 1})` });
      }
      if (list.length) pedRows.push(totalRow);
      const pedidos = {
        name: 'Pedidos',
        rows: pedRows,
        cols: [10, 17, 26, 16, 13, 12, 10, 10, 13, 12, 13, 15, 18, 17, ...(includeCosts ? [12, 12, 10] : [])],
        freeze: `A${first}`,
        autoFilter: `A${first - 1}:${xl(pedHead.length - 1)}${Math.max(first, last)}`,
        merges: p1.merges,
        heights: { 0: 26, [first - 2]: 30 },
      };

      /* Hoja Detalle */
      const detHead = ['N.º pedido', 'Fecha', 'Cliente', 'Código', 'Producto', 'Marca', 'Categoría', 'Cantidad', 'Precio unit.', 'Importe'];
      if (includeCosts) detHead.push('Costo unit.', 'Margen línea');
      const d1 = title('Detalle por producto vendido', detHead.length);
      const detRows = [...d1.rows, detHead.map((h) => ({ v: h, s: 'header' }))];
      const dFirst = detRows.length + 1;
      let detUnits = 0;
      let detMargin = 0;
      list.forEach((o) =>
        o.items.forEach((it) => {
          detUnits += it.qty;
          detMargin += r2(it.qty * (it.price / 1.18 - store.product(it.productId).cost));
          const r = detRows.length + 1;
          const p = store.product(it.productId);
          const row = [{ v: o.id, s: 'int' }, { v: o.createdAt, date: true }, store.customer(o.customerId).name, p.barcode, p.name, p.brand || '', p.category, { v: it.qty, s: 'int' }, { v: it.price, s: 'money' }, { v: r2(it.qty * it.price), s: 'money', f: `H${r}*I${r}` }];
          if (includeCosts) row.push({ v: p.cost, s: 'money' }, { v: r2(it.qty * (it.price / 1.18 - p.cost)), s: 'money', f: `ROUND(H${r}*(I${r}/1.18-K${r}),2)` });
          detRows.push(row);
        })
      );
      const dLast = detRows.length;
      if (dLast >= dFirst) {
        const tr = [{ v: 'TOTAL', s: 'totalLabel' }, ...Array(6).fill({ v: '', s: 'totalLabel' }), { v: detUnits, s: 'totalInt', f: `SUBTOTAL(109,H${dFirst}:H${dLast})` }, { v: '', s: 'totalLabel' }, { v: r2(tot), s: 'totalMoney', f: `SUBTOTAL(109,J${dFirst}:J${dLast})` }];
        if (includeCosts) tr.push({ v: '', s: 'totalLabel' }, { v: r2(detMargin), s: 'totalMoney', f: `SUBTOTAL(109,L${dFirst}:L${dLast})` });
        detRows.push(tr);
      }
      const detalle = {
        name: 'Detalle',
        rows: detRows,
        cols: [10, 17, 26, 16, 24, 14, 15, 10, 12, 13, ...(includeCosts ? [12, 13] : [])],
        freeze: `A${dFirst}`,
        autoFilter: `A${dFirst - 1}:${xl(detHead.length - 1)}${Math.max(dFirst, dLast)}`,
        merges: d1.merges,
        tab: 'FF1D5FBF',
        heights: { 0: 26, [dFirst - 2]: 30 },
      };

      /* Hoja Por producto */
      const prodHead = ['Producto', 'Marca', 'Categoría', 'Unidades', 'Ventas', '% de ventas', 'Stock actual', 'Demanda 30 días (IA)', 'Cobertura (días)'];
      const pr1 = title('Ventas por producto', prodHead.length);
      const prodRows = [...pr1.rows, prodHead.map((h) => ({ v: h, s: 'header' }))];
      const pFirst = prodRows.length + 1;
      const per = {};
      list.forEach((o) => o.items.forEach((it) => {
        per[it.productId] = per[it.productId] || { units: 0, sales: 0 };
        per[it.productId].units += it.qty;
        per[it.productId].sales += it.qty * it.price;
      }));
      const prodIds = Object.keys(per).sort((a, b) => per[b].sales - per[a].sales);
      const pLast = pFirst + prodIds.length - 1;
      prodIds.forEach((id, i) => {
        const r = pFirst + i;
        const p = store.product(id);
        const d = services.forecast.demand30(id);
        prodRows.push([p.name, p.brand || '', p.category, { v: per[id].units, s: 'int' }, { v: r2(per[id].sales), s: 'money' }, { v: per[id].sales / (tot || 1), s: 'pct', f: `IF(SUM(E$${pFirst}:E$${pLast})=0,0,E${r}/SUM(E$${pFirst}:E$${pLast}))` }, { v: p.stock, s: 'int' }, { v: d, s: 'int' }, { v: d ? Math.floor((p.stock / d) * 30) : 0, s: 'int', f: `IF(H${r}=0,0,ROUNDDOWN(G${r}/H${r}*30,0))` }]);
      });
      if (prodIds.length) prodRows.push([{ v: 'TOTAL', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: detUnits, s: 'totalInt', f: `SUM(D${pFirst}:D${pLast})` }, { v: r2(tot), s: 'totalMoney', f: `SUM(E${pFirst}:E${pLast})` }, { v: 1, s: 'totalPct', f: `SUM(F${pFirst}:F${pLast})` }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }]);
      const porProducto = { name: 'Por producto', rows: prodRows, cols: [26, 14, 16, 11, 13, 12, 12, 18, 15], freeze: `A${pFirst}`, merges: pr1.merges, tab: 'FF0F7B2C', heights: { 0: 26, [pFirst - 2]: 30 } };

      /* Hoja Resumen */
      const delivered = list.filter((o) => o.status === 'entregado').length;
      const units = list.reduce((a, o) => a + services.orders.units(o), 0);
      const res = title('Reporte de ventas — Distribuidora Vergara S.A.C.', 7);
      const pt = `'Pedidos'!`;
      const kpiStart = res.rows.length + 2;
      const resRows = [...res.rows, [{ v: 'Indicador', s: 'header' }, { v: 'Valor', s: 'header' }]];
      const k = (label, cell) => resRows.push([{ v: label, s: 'label' }, cell]);
      const has = list.length > 0;
      k('Pedidos', { v: list.length, s: 'int', f: has ? `COUNT(${pt}A${first}:A${last})` : undefined });
      k('Unidades vendidas', { v: units, s: 'int', f: has ? `SUM(${pt}H${first}:H${last})` : undefined });
      k('Ventas totales (con IGV)', { v: r2(tot), s: 'bigMoney', f: has ? `SUM(${pt}K${first}:K${last})` : undefined });
      k('Operaciones gravadas', { v: baseSum, s: 'money', f: has ? `SUM(${pt}I${first}:I${last})` : undefined });
      k('IGV (18 %)', { v: igvSum, s: 'money', f: has ? `SUM(${pt}J${first}:J${last})` : undefined });
      k('Ticket promedio', { v: list.length ? r2(tot / list.length) : 0, s: 'money', f: `IF(B${kpiStart}=0,0,B${kpiStart + 2}/B${kpiStart})` });
      k('Pedidos entregados', { v: delivered, s: 'int' });
      k('% entregados', { v: list.length ? delivered / list.length : 0, s: 'pct', f: `IF(B${kpiStart}=0,0,B${kpiStart + 6}/B${kpiStart})` });
      if (includeCosts) {
        k('Costo de lo vendido', { v: costSum, s: 'money', f: has ? `SUM(${pt}O${first}:O${last})` : undefined });
        k('Margen bruto', { v: r2(baseSum - costSum), s: 'bigMoney', f: `B${kpiStart + 3}-B${kpiStart + 8}` });
        k('% margen', { v: baseSum ? (baseSum - costSum) / baseSum : 0, s: 'pct', f: `IF(B${kpiStart + 3}=0,0,B${kpiStart + 9}/B${kpiStart + 3})` });
      }
      resRows.push([]);
      resRows.push([{ v: 'Ventas por cliente', s: 'title' }]);
      const cliHead = ['Cliente', 'Distrito', 'Segmento IA', 'Pedidos', 'Unidades', 'Total', '% del total'];
      resRows.push(cliHead.map((h) => ({ v: h, s: 'header' })));
      const cFirst = resRows.length + 1;
      const byC = {};
      list.forEach((o) => {
        byC[o.customerId] = byC[o.customerId] || { n: 0, u: 0, t: 0 };
        byC[o.customerId].n++;
        byC[o.customerId].u += services.orders.units(o);
        byC[o.customerId].t += o.total;
      });
      const cIds = Object.keys(byC).sort((a, b) => byC[b].t - byC[a].t);
      const cLast = cFirst + cIds.length - 1;
      cIds.forEach((cid, i) => {
        const r = cFirst + i;
        const c = store.customer(cid);
        resRows.push([c.name, c.district, seg(cid), { v: byC[cid].n, s: 'int' }, { v: byC[cid].u, s: 'int' }, { v: r2(byC[cid].t), s: 'money' }, { v: byC[cid].t / (tot || 1), s: 'pct', f: `IF(SUM(F$${cFirst}:F$${cLast})=0,0,F${r}/SUM(F$${cFirst}:F$${cLast}))` }]);
      });
      if (cIds.length) resRows.push([{ v: 'TOTAL', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: '', s: 'totalLabel' }, { v: list.length, s: 'totalInt', f: `SUM(D${cFirst}:D${cLast})` }, { v: units, s: 'totalInt', f: `SUM(E${cFirst}:E${cLast})` }, { v: r2(tot), s: 'totalMoney', f: `SUM(F${cFirst}:F${cLast})` }, { v: 1, s: 'totalPct', f: `SUM(G${cFirst}:G${cLast})` }]);
      const resumen = { name: 'Resumen', rows: resRows, cols: [30, 18, 14, 10, 11, 14, 12], merges: res.merges, heights: { 0: 26 } };

      return [resumen, pedidos, detalle, porProducto];
    },

    downloadSalesExcel({ orders, filterLabel }) {
      const auth = services.auth;
      auth.require('ventas.exportar');
      const includeCosts = auth.can('costos.ver');
      const acc = auth.current();
      const sheets = this.salesWorkbook({ orders, filterLabel, includeCosts, userName: acc ? acc.name : '' });
      const bytes = services.xlsx.build(sheets, { title: 'Reporte de ventas Vergara' });
      const stamp = new Date().toISOString().slice(0, 10);
      services.xlsx.download(`ventas-vergara-${stamp}.xlsx`, bytes);
      auth.log('excel.descargado', `${orders.length} pedidos · ${filterLabel}${includeCosts ? ' · con costos' : ''}`);
      VIL.store.save();
      return { includeCosts, count: orders.length };
    },
  };

  services.reports = reports;
})();
