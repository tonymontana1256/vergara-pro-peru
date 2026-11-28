/* Pantalla: Panel de Ventas (pedidos con filtros, ventas por cliente y exportación CSV). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { status: 'todos', q: '' };

  views.sales = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const all = store.state.orders;
      const list = services.orders.list({ status: local.status, q: local.q });
      const total = list.reduce((s, o) => s + o.total, 0);
      const byCustomer = services.orders.salesByCustomer();
      const anomalies = services.analytics.anomalies();
      const count = (st) => (st === 'todos' ? all.length : all.filter((o) => o.status === st).length);
      const filters = ['todos', 'pendiente', 'listo', 'entregado']
        .map(
          (st) =>
            `<button class="chip" data-action="status" data-status="${st}" aria-pressed="${local.status === st}">${
              st === 'todos' ? 'Todos' : ui.orderStatus[st].label
            } <b>${count(st)}</b></button>`
        )
        .join('');

      const rows = list
        .map((o) => {
          const c = store.customer(o.customerId);
          const anomaly = anomalies.flagged.find((f) => f.orderId === o.id);
          return `<tr>
            <td><div class="row-title">#${o.id} · ${ui.esc(c.name)}</div><div class="row-sub">${ui.esc(services.orders.summary(o))}</div></td>
            <td class="hide-sm"><span class="subtle">${ui.dateTime(o.createdAt)}</span></td>
            <td class="r"><b>${ui.money(o.total)}</b></td>
            <td>${ui.statusBadge(o.status)}</td>
            <td class="hide-sm">${ui.riskBadge(o.risk)} ${anomaly ? ui.badge('danger', 'Atípico', 'alert') : ''}</td>
          </tr>`;
        })
        .join('');

      return `
      <div class="page-head">
        <div><h1>Panel de Ventas</h1><p>Pedidos registrados, ventas por cliente y reportes para Excel.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${ctx.role === 'ventas' ? `<a class="btn btn-primary" href="#/tienda">${ui.icon('plus')}Nuevo pedido</a>` : ''}
          <button class="btn" data-action="export">${ui.icon('download')}Exportar pedidos (CSV)</button>
        </div>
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
              <thead><tr><th>Pedido</th><th class="hide-sm">Fecha</th><th class="r">Total</th><th>Estado</th><th class="hide-sm">IA</th></tr></thead>
              <tbody>${rows || `<tr><td colspan="5" class="empty">No hay pedidos con este filtro.</td></tr>`}</tbody>
              <tfoot><tr><td>Total mostrado (${list.length})</td><td class="hide-sm"></td><td class="r">${ui.money(total)}</td><td colspan="2"></td></tr></tfoot>
            </table>
          </div>
          <p class="subtle" style="margin-top:10px">${ui.icon('shield')} El riesgo lo estima un árbol de decisión; "Atípico" lo marca DBSCAN al comparar con los pedidos recientes.</p>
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
          <section class="card">
            <div class="card-head"><h2>${ui.icon('chart')}Resumen</h2></div>
            <div class="metric-row" style="margin:0">
              <div class="metric"><span>Pedidos</span><strong>${all.length}</strong></div>
              <div class="metric"><span>Ventas</span><strong>${ui.money(all.reduce((s, o) => s + o.total, 0))}</strong></div>
              <div class="metric"><span>Ticket promedio</span><strong>${ui.money(all.length ? all.reduce((s, o) => s + o.total, 0) / all.length : 0)}</strong></div>
              <div class="metric"><span>Pendientes</span><strong>${count('pendiente')}</strong></div>
            </div>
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
        if (el.dataset.action === 'export') {
          const list = services.orders.list({ status: local.status, q: local.q });
          const stamp = new Date().toISOString().slice(0, 10);
          services.exporter.download(`pedidos-vergara-${stamp}.csv`, services.exporter.ordersCSV(list));
          ui.toast(`Se exportaron ${list.length} pedidos.`, 'ok');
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
