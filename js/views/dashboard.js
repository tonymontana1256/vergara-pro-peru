/* Pantalla: Dashboard Ejecutivo (seis indicadores clave, ventas, demanda proyectada y alertas de la IA). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  function kpi(icon, label, value, note) {
    const { ui } = VIL;
    return `<div class="kpi"><div class="kpi-label">${ui.icon(icon)}${label}</div><div class="kpi-value">${value}</div>${note ? `<div class="kpi-note">${note}</div>` : ''}</div>`;
  }

  views.dashboard = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const k = services.orders.kpis();
      const sales = services.orders.salesByProduct().filter((r) => r.units > 0).slice(0, 8);
      const fc = services.forecast;
      const demand = store
        .products()
        .map((p) => ({ p, d: fc.demand30(p.id), cov: fc.coverageDays(p.id) }))
        .sort((a, b) => a.cov - b.cov)
        .slice(0, 8);
      const anomalies = services.analytics.anomalies().flagged.slice(0, 5);
      const highRisk = store.state.orders.filter((o) => o.risk === 'Alto' && o.status !== 'entregado');
      const seg = services.analytics.segments();
      const alerts = services.inventory.alerts();

      const coverBadge = (cov, d, stock) => {
        if (cov >= 30) return ui.badge('ok', 'Cubierto');
        if (cov >= 7) return ui.badge('warn', `${Math.floor(cov)} días`, 'clock');
        return ui.badge('danger', `Faltan ${ui.num(Math.max(0, d - stock))}`, 'alert');
      };

      return `
      <div class="page-head">
        <div><h1>Dashboard ejecutivo</h1><p>Indicadores del día actualizados en tiempo real.</p></div>
        <a class="btn" href="#/ia">${ui.icon('sparkles')}Ver modelos de IA</a>
      </div>
      <div class="kpis" style="margin-bottom:16px">
        ${kpi('box', 'Pedidos', ui.num(k.orders), `${store.state.orders.filter((o) => o.status === 'pendiente').length} por preparar`)}
        ${kpi('tag', 'Ventas', ui.money(k.sales), `Ticket promedio ${ui.money(k.orders ? k.sales / k.orders : 0)}`)}
        ${kpi('checkCircle', 'Entregas completadas', ui.pct(k.deliveredPct), `${store.state.orders.filter((o) => o.status === 'entregado').length} de ${k.orders} pedidos`)}
        ${kpi('clock', 'Tiempo promedio de atención', ui.duration(k.attentionMin), 'Desde la confirmación hasta "listo"')}
        ${kpi('truck', 'Costo de distribución', ui.money(k.distributionCost), `Ruta del día: ${ui.km(k.routeKm)}`)}
        ${kpi('alert', 'Productos en riesgo de rotura', ui.num(k.atRisk), alerts.length ? alerts.map((p) => p.name).slice(0, 2).join(', ') + (alerts.length > 2 ? '…' : '') : 'Stock sobre el punto de reorden')}
      </div>

      <div class="grid grid-2" style="margin-bottom:16px">
        <section class="card" aria-labelledby="sp-h">
          <div class="card-head"><h2 id="sp-h">${ui.icon('chart')}Ventas por producto</h2><span class="subtle">unidades · pedidos registrados</span></div>
          ${
            sales.length
              ? ui.hbars(
                  sales.map((r) => ({ label: r.product.name, value: r.units, valueText: `${ui.num(r.units)} und`, tip: `${r.product.name}: ${r.units} und · ${ui.money(r.units * r.product.price)}` })),
                  { ariaLabel: 'Unidades vendidas por producto' }
                )
              : '<p class="empty">Sin ventas registradas.</p>'
          }
        </section>
        <section class="card" aria-labelledby="dm-h">
          <div class="card-head"><h2 id="dm-h">${ui.icon('sparkles')}Demanda proyectada a 30 días (IA)</h2><span class="subtle">menor cobertura primero</span></div>
          ${ui.hbars(
            demand.map(({ p, d, cov }) => ({
              label: p.name,
              value: d,
              valueText: ui.num(d),
              aside: coverBadge(cov, d, p.stock),
              tip: `${p.name}\nDemanda 30 días: ${ui.num(d)} und\nStock: ${ui.num(p.stock)} und\nCobertura: ${cov === Infinity ? '—' : Math.floor(cov) + ' días'}`,
            })),
            { ariaLabel: 'Demanda proyectada a 30 días por producto', color: 'var(--series-1)' }
          )}
        </section>
      </div>

      <div class="grid grid-3">
        <section class="card" aria-labelledby="al-h">
          <div class="card-head"><h2 id="al-h">${ui.icon('shield')}Alertas de la IA</h2></div>
          <ul class="list">
            ${highRisk
              .map((o) => `<li class="notif">${ui.icon('shield')}<div><b>Pedido #${o.id}</b> de ${ui.esc(store.customer(o.customerId).name)} con riesgo alto (${ui.money(o.total)}).<div class="subtle">Árbol de decisión · revisar antes de despachar</div></div></li>`)
              .join('')}
            ${anomalies
              .map(
                (a) => `<li class="notif">${ui.icon('alert')}<div><b>${a.session ? `Pedido ${a.ref}` : `Pedido ${a.ref}`}</b> · ${ui.esc(store.customer(a.customerId).name)}: ${ui.esc(a.reason)} (${ui.money(a.amount)}, ${a.units} und).<div class="subtle">DBSCAN · ${ui.shortDate(a.at)}</div></div></li>`
              )
              .join('')}
            ${alerts.map((p) => `<li class="notif">${ui.icon('box')}<div><b>${ui.esc(p.name)}</b> en ${p.stock} und (reorden: ${p.reorderPoint}).<div class="subtle">Reposición sugerida: ${ui.num(services.inventory.eoq(p.id))} und (EOQ)</div></div></li>`).join('')}
          </ul>
        </section>
        <section class="card" aria-labelledby="sg-h">
          <div class="card-head"><h2 id="sg-h">${ui.icon('users')}Segmentos de clientes</h2><span class="subtle">K-Means</span></div>
          <ul class="list">${seg.summary
            .map(
              (s) => `<li><div class="list-row"><span style="display:flex;gap:8px;align-items:center">${ui.shapeSwatch(s.shape, s.color)}<b>${s.name}</b></span><b>${s.count}</b></div>
              <div class="subtle">${ui.dec1(s.avgFreq)} pedidos/mes · ticket ${ui.money(s.avgTicket)}</div><div class="subtle">${ui.esc(s.hint)}</div></li>`
            )
            .join('')}</ul>
        </section>
        <section class="card" aria-labelledby="op-h">
          <div class="card-head"><h2 id="op-h">${ui.icon('layers')}Operación</h2></div>
          <ul class="list">
            <li class="list-row"><span>Pedidos por preparar</span>${ui.badge('warn', String(store.state.orders.filter((o) => o.status === 'pendiente').length), 'clock')}</li>
            <li class="list-row"><span>En ruta de reparto</span>${ui.badge('info', String(store.state.orders.filter((o) => o.status === 'listo').length), 'truck')}</li>
            <li class="list-row"><span>Entregados</span>${ui.badge('ok', String(store.state.orders.filter((o) => o.status === 'entregado').length))}</li>
            <li class="list-row"><span>Movimientos de stock hoy</span><b>${store.state.movements.filter((m) => Date.now() - m.at < 86400000).length}</b></li>
          </ul>
          ${ctx.can('usuarios.gestionar') ? `<a class="btn btn-sm" style="margin-top:12px" href="#/usuarios">${ui.icon('users')}Usuarios y permisos</a>
          <button class="btn btn-ghost btn-sm" style="margin-top:12px" data-action="reset">${ui.icon('refresh')}Reiniciar datos de demostración</button>` : ''}
        </section>
      </div>`;
    },

    mount(root) {
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action="reset"]');
        if (!el) return;
        if (globalThis.confirm && !globalThis.confirm('¿Restaurar los datos de demostración? Se perderán los pedidos registrados en este navegador.')) return;
        VIL.store.reset();
        VIL.ui.toast('Se restauraron los datos de demostración.', 'ok');
      });
    },
  };
})();
