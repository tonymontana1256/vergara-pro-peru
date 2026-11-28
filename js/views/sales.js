/* Pantalla: Panel de Ventas (pedidos con filtros, Excel de ventas, facturas, rastreo y ventas por cliente).
 * Lo que se ve depende de los permisos de la cuenta: Excel, costos/márgenes, facturas y rastreo.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { status: 'todos', q: '' };

  function filterLabel() {
    const st = local.status === 'todos' ? 'Todos los estados' : VIL.ui.orderStatus[local.status].label;
    return local.q ? `${st} · búsqueda "${local.q}"` : st;
  }

  views.sales = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const can = ctx.can;
      const all = store.state.orders;
      const list = services.orders.list({ status: local.status, q: local.q });
      const total = list.reduce((s, o) => s + o.total, 0);
      const byCustomer = services.orders.salesByCustomer();
      const anomalies = services.analytics.anomalies();
      const showCost = can('costos.ver');
      const count = (st) => (st === 'todos' ? all.length : all.filter((o) => o.status === st).length);
      const cost = showCost ? list.reduce((s, o) => s + services.reports.orderCost(o), 0) : 0;
      const filters = ['todos', 'pendiente', 'listo', 'entregado']
        .map((st) => `<button class="chip" data-action="status" data-status="${st}" aria-pressed="${local.status === st}">${st === 'todos' ? 'Todos' : ui.orderStatus[st].label} <b>${count(st)}</b></button>`)
        .join('');

      const rows = list
        .map((o) => {
          const c = store.customer(o.customerId);
          const anomaly = anomalies.flagged.find((f) => f.orderId === o.id);
          const margin = showCost ? o.total / 1.18 - services.reports.orderCost(o) : 0;
          return `<tr>
            <td><div class="row-title">#${o.id} · ${ui.esc(c.name)}</div><div class="row-sub">${ui.esc(services.orders.summary(o))}</div></td>
            <td class="hide-sm"><span class="subtle">${ui.dateTime(o.createdAt)}</span></td>
            <td class="r"><b>${ui.money(o.total)}</b></td>
            ${showCost ? `<td class="r hide-sm"><span class="${margin >= 0 ? 'ok-text' : ''}">${ui.money(margin)}</span></td>` : ''}
            <td>${ui.statusBadge(o.status)}</td>
            <td class="hide-sm">${ui.riskBadge(o.risk)} ${anomaly ? ui.badge('danger', 'Atípico', 'alert') : ''}</td>
            <td class="row-actions">
              ${can('factura.ver') ? `<a class="icon-btn" href="#/factura/${o.id}" data-tip="Ver factura ${services.reports.invoiceNumber(o)}" aria-label="Factura del pedido ${o.id}">${ui.icon('receipt')}</a>` : ''}
              ${can('pedidos.rastrear') && o.status !== 'entregado' ? `<a class="icon-btn" href="#/rastreo/${o.id}" data-tip="Rastrear en Google Maps" aria-label="Rastrear pedido ${o.id}">${ui.icon('navigation')}</a>` : ''}
            </td>
          </tr>`;
        })
        .join('');

      return `
      <div class="page-head">
        <div><h1>Panel de ventas</h1><p>Pedidos, comprobantes y reportes en Excel.</p></div>
        <div class="head-actions">
          ${can('tienda.comprar') ? `<a class="btn-pill btn-pill-light" href="#/tienda">${ui.icon('plus')}Nuevo pedido</a>` : ''}
          ${
            can('ventas.exportar')
              ? `<button class="btn-pill btn-pill-excel" data-action="excel">${ui.icon('sheet')}Descargar Excel</button>`
              : `<button class="btn-pill btn-pill-muted" disabled data-tip="Su cuenta no tiene el permiso “Descargar el Excel de ventas”. Pídalo a Gerencia.">${ui.icon('lock')}Excel (sin permiso)</button>`
          }
        </div>
      </div>
      <div class="kpis kpis-4" style="margin-bottom:16px">
        <div class="kpi"><div class="kpi-label">${ui.icon('box')}Pedidos</div><div class="kpi-value">${list.length}</div><div class="kpi-note">${ui.esc(filterLabel())}</div></div>
        <div class="kpi"><div class="kpi-label">${ui.icon('tag')}Ventas (con IGV)</div><div class="kpi-value">${ui.money(total)}</div><div class="kpi-note">IGV incluido: ${ui.money(total - total / 1.18)}</div></div>
        <div class="kpi"><div class="kpi-label">${ui.icon('chart')}Ticket promedio</div><div class="kpi-value">${ui.money(list.length ? total / list.length : 0)}</div><div class="kpi-note">${count('pendiente')} pedido(s) por preparar</div></div>
        ${
          showCost
            ? `<div class="kpi"><div class="kpi-label">${ui.icon('sparkles')}Margen bruto</div><div class="kpi-value">${ui.money(total / 1.18 - cost)}</div><div class="kpi-note">${ui.pct(total ? (total / 1.18 - cost) / (total / 1.18) : 0, 1)} sobre la venta sin IGV</div></div>`
            : `<div class="kpi kpi-locked"><div class="kpi-label">${ui.icon('lock')}Margen bruto</div><div class="kpi-value">•••</div><div class="kpi-note">Requiere el permiso “Ver costos y márgenes”</div></div>`
        }
      </div>
      <div class="grid grid-main-aside">
        <section class="card" aria-labelledby="orders-h">
          <div class="card-head"><h2 id="orders-h">${ui.icon('box')}Pedidos</h2></div>
          <div class="toolbar">
            <div class="chips" role="group" aria-label="Filtrar por estado">${filters}</div>
            <label class="search"><span class="sr-only">Buscar pedido o cliente</span>${ui.icon('search')}
              <input class="input" id="sales-search" type="search" placeholder="Buscar cliente o n.º de pedido" value="${ui.esc(local.q)}" data-action="search" autocomplete="off">
            </label>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Pedido</th><th class="hide-sm">Fecha</th><th class="r">Total</th>${showCost ? '<th class="r hide-sm">Margen</th>' : ''}<th>Estado</th><th class="hide-sm">IA</th><th></th></tr></thead>
              <tbody>${rows || `<tr><td colspan="7" class="empty">No hay pedidos con este filtro.</td></tr>`}</tbody>
              <tfoot><tr><td>Total mostrado (${list.length})</td><td class="hide-sm"></td><td class="r">${ui.money(total)}</td>${showCost ? `<td class="r hide-sm">${ui.money(total / 1.18 - cost)}</td>` : ''}<td colspan="3"></td></tr></tfoot>
            </table>
          </div>
          <p class="subtle" style="margin-top:10px">${ui.icon('shield')} Riesgo estimado por un árbol de decisión; "Atípico" lo marca DBSCAN. El Excel respeta el filtro actual${showCost ? ' e incluye costos y márgenes' : ''}.</p>
        </section>
        <aside class="stack">
          <section class="card" aria-labelledby="bycust-h">
            <div class="card-head"><h2 id="bycust-h">${ui.icon('users')}Ventas por cliente</h2></div>
            ${
              byCustomer.length
                ? ui.hbars(
                    byCustomer.map((r) => ({
                      label: r.customer.name,
                      value: r.total,
                      valueText: ui.money(r.total),
                      tip: `${r.customer.name}\n${r.orders} pedido(s) · ${ui.money(r.total)}\nSegmento IA: ${services.analytics.segmentOf(r.customer.id)}`,
                    })),
                    { ariaLabel: 'Ventas por cliente' }
                  )
                : '<p class="empty">Sin ventas.</p>'
            }
          </section>
          <section class="card excel-card">
            <div class="card-head"><h2>${ui.icon('sheet')}Reporte en Excel</h2></div>
            <ul class="mini-checks">
              <li>${ui.icon('checkCircle')}Resumen con indicadores y ventas por cliente</li>
              <li>${ui.icon('checkCircle')}Pedidos con IGV, comprobante y estado (con filtros)</li>
              <li>${ui.icon('checkCircle')}Detalle por producto y ventas por producto</li>
              <li class="${showCost ? '' : 'off'}">${ui.icon(showCost ? 'checkCircle' : 'lock')}Costos y márgenes ${showCost ? '' : '(requiere permiso)'}</li>
            </ul>
          </section>
        </aside>
      </div>`;
    },

    mount(root, ctx) {
      const { services, ui } = VIL;
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        if (el.dataset.action === 'status') {
          local.status = el.dataset.status;
          ctx.app.render();
        }
        if (el.dataset.action === 'excel') {
          try {
            const list = services.orders.list({ status: local.status, q: local.q });
            const res = services.reports.downloadSalesExcel({ orders: list, filterLabel: filterLabel() });
            ui.toast(`Excel descargado: ${res.count} pedidos en 4 hojas${res.includeCosts ? ', con costos y márgenes' : ''}.`, 'ok');
          } catch (err) {
            ui.toast(err.message, 'danger');
          }
        }
      });
      root.addEventListener('input', (e) => {
        if (e.target.dataset.action === 'search') {
          local.q = e.target.value;
          ctx.app.render();
        }
      });
    },
  };
})();
