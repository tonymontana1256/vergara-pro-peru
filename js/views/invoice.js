/* Pantalla: factura electrónica (representación impresa). Se imprime o guarda como PDF desde el navegador. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  function longDate(ts) {
    return new Date(ts).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  views.invoice = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const order = store.order(ctx.param);
      const inv = services.reports.invoice(order);
      const back = ctx.role === 'cliente' ? '#/pedidos' : services.auth.can('ventas.ver') ? '#/ventas' : '#/pedidos';
      return `<div class="invoice-page">
        <div class="invoice-actions no-print">
          <a class="btn-pill btn-pill-light" href="${back}">← Volver</a>
          <span class="grow"></span>
          ${services.auth.can('pedidos.rastrear') && order.status !== 'entregado' ? `<a class="btn-pill btn-pill-light" href="#/rastreo/${order.id}">${ui.icon('navigation')}Rastrear pedido</a>` : ''}
          <button class="btn-pill" data-inv="print">${ui.icon('printer')}Imprimir o guardar PDF</button>
        </div>
        <article class="invoice" aria-label="Factura ${ui.esc(inv.number)}">
          <div class="inv-watermark" aria-hidden="true">DEMOSTRACIÓN</div>
          <header class="inv-head">
            <div class="inv-issuer">
              <div class="inv-logo"><span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span></div>
              <b>${ui.esc(inv.issuer.name.toUpperCase())}</b>
              <span>${ui.esc(inv.issuer.address)}</span>
              <span>Distribución de productos de consumo masivo</span>
            </div>
            <div class="inv-box">
              <span>R.U.C. ${ui.esc(inv.issuer.ruc)}</span>
              <b>FACTURA ELECTRÓNICA</b>
              <span class="inv-num">${ui.esc(inv.number)}</span>
            </div>
          </header>
          <section class="inv-meta">
            <dl>
              <dt>Señor(es)</dt><dd>${ui.esc(inv.customer.name)}</dd>
              <dt>R.U.C.</dt><dd>${ui.esc(inv.customer.doc)}</dd>
              <dt>Dirección</dt><dd>${ui.esc(inv.customer.district)}, Lima</dd>
            </dl>
            <dl>
              <dt>Fecha de emisión</dt><dd>${longDate(inv.issuedAt)}</dd>
              <dt>Fecha de vencimiento</dt><dd>${longDate(inv.dueAt)}</dd>
              <dt>Moneda</dt><dd>Soles (PEN)</dd>
              <dt>Pedido</dt><dd>#${inv.orderId} · ${ui.esc(ui.orderStatus[inv.status].label)}</dd>
            </dl>
          </section>
          <table class="inv-table">
            <thead><tr><th class="r">Cant.</th><th>Unidad</th><th>Código</th><th>Descripción</th><th class="r">V. unitario</th><th class="r">P. unitario</th><th class="r">Importe</th></tr></thead>
            <tbody>${inv.lines
              .map((l) => `<tr><td class="r">${l.qty}</td><td>${l.unit}</td><td class="mono">${l.code}</td><td>${ui.esc(l.description)}</td><td class="r">${l.unitValue.toFixed(2)}</td><td class="r">${l.unitPrice.toFixed(2)}</td><td class="r">${l.amount.toFixed(2)}</td></tr>`)
              .join('')}</tbody>
          </table>
          <section class="inv-bottom">
            <p class="inv-words"><b>SON:</b> ${ui.esc(inv.words)}</p>
            <dl class="inv-totals">
              <dt>Op. gravadas</dt><dd>${ui.money(inv.base)}</dd>
              <dt>IGV (18 %)</dt><dd>${ui.money(inv.igv)}</dd>
              <dt class="t">Importe total</dt><dd class="t">${ui.money(inv.total)}</dd>
            </dl>
          </section>
          <footer class="inv-foot">
            <p>Representación impresa de la factura electrónica. Forma de pago: crédito a 15 días.</p>
            <p><b>Documento de demostración generado por el prototipo académico Vergara Intelligent Logistics: no tiene valor tributario.</b> Los números de RUC son ficticios.</p>
          </footer>
        </article>
      </div>`;
    },

    mount(root, ctx) {
      const { services, store } = VIL;
      services.auth.log('factura.vista', `Pedido #${ctx.param}`);
      store.save();
      root.addEventListener('click', (e) => {
        if (e.target.closest('[data-inv="print"]')) window.print();
      });
    },
  };
})();
