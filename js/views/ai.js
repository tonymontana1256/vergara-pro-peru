/* Pantalla: Laboratorio de IA (Gerencia). Muestra los 6 algoritmos con sus métricas reales,
 * calculadas en el navegador con los datos del histórico de 12 meses.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { product: 'P01' };

  function metric(label, value) {
    return `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`;
  }

  function regressionCard() {
    const { ui, store, services } = VIL;
    const m = services.forecast.model(local.product);
    const p = store.product(local.product);
    const weeks = store.history.weekStarts;
    const n = m.values.length;
    const actual = m.raw.map((y, i) => ({ x: i, y, tip: `Semana del ${ui.shortDate(weeks[i])}\nVentas: ${ui.num(y)} und${y > m.values[i] ? ' (pico recortado para entrenar)' : ''}` }));
    const trend = [0, n - 1 + m.next.length].map((x) => ({ x, y: Math.max(0, m.reg.predict(x)) }));
    const proj = m.next.map((y, k) => ({ x: n + k, y, tip: `Proyección semana +${k + 1}: ${ui.num(y)} und` }));
    const xTicks = [0, 13, 26, 39, n - 1].map((i) => ({ x: i, label: ui.shortDate(weeks[i]) }));
    const all = store.products().map((q) => ({ q, mm: services.forecast.model(q.id) }));

    return `<section class="card" aria-labelledby="reg-h">
      <div class="card-head"><h2 id="reg-h">${ui.icon('chart')}1 · Regresión lineal: predicción de demanda</h2>
        <label class="field" style="min-width:200px"><span class="sr-only">Producto</span>
          <select class="select" id="reg-product" data-action="product">${store
            .products()
            .map((q) => `<option value="${q.id}" ${q.id === local.product ? 'selected' : ''}>${ui.esc(q.name)}</option>`)
            .join('')}</select></label></div>
      <div class="metric-row">
        ${metric('Demanda 30 días', `${ui.num(m.demand30)} und`)}
        ${metric('Tendencia', `${m.slope >= 0 ? '+' : ''}${ui.dec1(m.slope)} und/sem`)}
        ${metric('R²', m.r2.toFixed(2))}
        ${metric('Entrenamiento', `${m.epochs} épocas · ${m.ms.toFixed(1)} ms`)}
      </div>
      ${ui.lineChart({
        series: [
          { name: 'Ventas semanales', color: 'var(--series-1)', points: actual, dotR: 0 },
          { name: 'Tendencia (regresión)', color: 'var(--series-2)', points: trend },
          { name: 'Proyección', color: 'var(--series-2)', dashed: true, points: [{ x: n - 1, y: Math.max(0, m.reg.predict(n - 1)) }, ...proj], dotR: 4 },
        ],
        xTicks,
        xBand: { from: n - 0.5, to: n - 1 + m.next.length, label: '30 días' },
        ariaLabel: `Ventas semanales de ${p.name} y tendencia proyectada`,
      })}
      <p class="subtle" style="margin-top:8px">Gradiente descendente sobre 52 semanas (picos atípicos recortados: ${m.clipped}). Cada venta nueva se suma a la semana en curso y el modelo se reentrena. Un R² bajo indica demanda estacional o irregular: la regresión solo capta la tendencia.</p>
      <details class="data-table"><summary>Ver R² y demanda de todos los productos</summary>
        <div class="table-wrap"><table><thead><tr><th>Producto</th><th class="r">R²</th><th class="r">Tendencia (und/sem)</th><th class="r">Demanda 30 d</th></tr></thead>
        <tbody>${all
          .map(({ q, mm }) => `<tr><td>${ui.esc(q.name)}</td><td class="r">${mm.r2.toFixed(2)}</td><td class="r">${ui.dec1(mm.slope)}</td><td class="r">${ui.num(mm.demand30)}</td></tr>`)
          .join('')}</tbody></table></div></details>
    </section>`;
  }

  function routeCard() {
    const { ui, services } = VIL;
    const plan = services.routes.plan();
    return `<section class="card" aria-labelledby="ast-h">
      <div class="card-head"><h2 id="ast-h">${ui.icon('route')}2 · A*: optimización de rutas</h2><a class="btn btn-sm" href="#/distribucion">${ui.icon('map')}Ver mapa</a></div>
      ${
        plan.stops.length
          ? `<div class="metric-row">
              ${metric('Vecino más cercano', ui.km(plan.nnDistance))}
              ${metric('A* (óptimo)', ui.km(plan.distance))}
              ${metric('Ahorro', ui.pct(plan.saving, 1))}
              ${metric('Estados explorados', ui.num(plan.expanded))}
            </div>
            ${ui.hbars(
              [
                { label: 'Vecino más cercano', value: plan.nnDistance, valueText: ui.km(plan.nnDistance), color: 'var(--text-3)' },
                { label: 'A*', value: plan.distance, valueText: ui.km(plan.distance) },
              ],
              { ariaLabel: 'Distancia de la ruta por método' }
            )}
            <p class="subtle" style="margin-top:8px">${plan.stops.length} paradas, ida y vuelta al almacén. Distancias con la fórmula de Haversine. Heurística: árbol de expansión mínima de las paradas pendientes (admisible, garantiza la ruta más corta). Tiempo: ${plan.ms.toFixed(1)} ms.</p>`
          : '<p class="empty">No hay pedidos listos para calcular una ruta.</p>'
      }
    </section>`;
  }

  function segmentsCard() {
    const { ui, services } = VIL;
    const seg = services.analytics.segments();
    const groups = seg.summary.map((s) => ({ name: s.name, shape: s.shape, color: s.color, count: s.count }));
    const idx = Object.fromEntries(seg.summary.map((s, i) => [s.name, i]));
    return `<section class="card" aria-labelledby="km-h">
      <div class="card-head"><h2 id="km-h">${ui.icon('users')}3 · K-Means: segmentación de clientes</h2></div>
      <div class="metric-row">
        ${metric('Clientes', seg.rows.length)}
        ${metric('Clústeres', 4)}
        ${metric('Silueta', seg.silhouette.toFixed(2))}
        ${metric('Iteraciones', seg.iterations)}
      </div>
      ${ui.scatter({
        points: seg.rows.map((r) => ({
          x: r.freq,
          y: r.ticket,
          group: idx[r.segment],
          tip: `${r.customer.name}\n${r.segment}\n${ui.dec1(r.freq)} pedidos/mes · ticket ${ui.money(r.ticket)}`,
        })),
        groups,
        xLabel: 'Frecuencia (pedidos por mes)',
        yLabel: 'Ticket promedio (S/)',
        xFormat: (v) => ui.dec1(v),
        yFormat: (v) => ui.num(v),
        ariaLabel: 'Clientes por frecuencia y ticket promedio, agrupados en 4 segmentos',
      })}
      <details class="data-table"><summary>Ver tabla de clientes</summary><div class="table-wrap"><table>
        <thead><tr><th>Cliente</th><th>Segmento</th><th class="r">Pedidos/mes</th><th class="r">Ticket</th></tr></thead>
        <tbody>${seg.rows
          .slice()
          .sort((a, b) => a.segment.localeCompare(b.segment))
          .map((r) => `<tr><td>${ui.esc(r.customer.name)}</td><td>${r.segment}</td><td class="r">${ui.dec1(r.freq)}</td><td class="r">${ui.money(r.ticket)}</td></tr>`)
          .join('')}</tbody></table></div></details>
    </section>`;
  }

  function dbscanCard() {
    const { ui, store, services } = VIL;
    const an = services.analytics.anomalies();
    const groups = [
      { name: 'Pedido normal', shape: 'circle', color: 'var(--series-1)', count: an.points.length - an.flagged.length },
      { name: 'Atípico (ruido)', shape: 'triangle', color: 'var(--status-critical)', count: an.flagged.length },
    ];
    return `<section class="card" aria-labelledby="db-h">
      <div class="card-head"><h2 id="db-h">${ui.icon('alert')}4 · DBSCAN: detección de anomalías</h2></div>
      <div class="metric-row">
        ${metric('Pedidos analizados', ui.num(an.points.length))}
        ${metric('Atípicos', an.flagged.length)}
        ${metric('ε / mín. puntos', `${an.eps} / ${an.minPts}`)}
        ${metric('Tiempo', `${an.ms.toFixed(1)} ms`)}
      </div>
      ${ui.scatter({
        points: an.points.map((p) => ({
          x: p.units,
          y: p.amount,
          group: p.anomaly ? 1 : 0,
          tip: `Pedido ${p.ref} · ${store.customer(p.customerId).name}\n${ui.money(p.amount)} · ${p.units} und${p.anomaly ? '\nAtípico' : ''}`,
        })),
        groups,
        xLabel: 'Unidades del pedido (escala log)',
        yLabel: 'Monto (S/, escala log)',
        logX: true,
        logY: true,
        ariaLabel: 'Pedidos recientes por unidades y monto; los atípicos se marcan con triángulo',
      })}
      <ul class="list" style="margin-top:10px">${an.flagged
        .map((a) => `<li class="notif">${ui.icon('alert')}<div><b>${a.ref}</b> · ${ui.esc(store.customer(a.customerId).name)} · ${ui.money(a.amount)}, ${a.units} und<div class="subtle">${ui.esc(a.reason)} · ${ui.shortDate(a.at)}</div></div></li>`)
        .join('')}</ul>
    </section>`;
  }

  function treeCard() {
    const { ui, services } = VIL;
    const cmp = services.analytics.compareModels();
    const tree = services.analytics.riskModel().model;
    const rules = services.analytics.rules().slice(0, 6);
    const classes = services.analytics.RISK_CLASSES;
    const tone = { Bajo: 'ok', Medio: 'warn', Alto: 'danger' };
    return `<section class="card" aria-labelledby="dt-h">
      <div class="card-head"><h2 id="dt-h">${ui.icon('shield')}5 · Árbol de decisión: riesgo del pedido</h2></div>
      <div class="metric-row">
        ${metric('Precisión (5-fold, 3 clases)', ui.pct(cmp.tree3.accuracy, 1))}
        ${metric('Pedidos de entrenamiento', ui.num(cmp.n))}
        ${metric('Profundidad', tree.depth())}
        ${metric('Reglas (hojas)', services.analytics.rules().length)}
      </div>
      <p class="subtle" style="margin-bottom:10px">Variables: monto, unidades, distancia al almacén y pedidos previos del cliente. Reglas extraídas del modelo (las más frecuentes):</p>
      <div class="stack" style="gap:8px">${rules
        .map(
          (r) => `<div class="rule"><div class="list-row">${ui.badge(tone[r.prediction], `Riesgo ${r.prediction.toLowerCase()}`, 'shield')}<span class="subtle">${r.n} pedidos · ${ui.pct(r.purity)} de acierto</span></div>
          <code>SI ${r.conditions.map((c) => ui.esc(c)).join(' Y ') || 'siempre'}</code></div>`
        )
        .join('')}</div>
      <details class="data-table"><summary>Ver matriz de confusión</summary><div class="table-wrap"><table>
        <thead><tr><th>Real \\ Predicho</th>${classes.map((c) => `<th class="r">${c}</th>`).join('')}</tr></thead>
        <tbody>${cmp.tree3.confusion.map((row, i) => `<tr><td><b>${classes[i]}</b></td>${row.map((v) => `<td class="r">${v}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div></details>
    </section>`;
  }

  function compareCard() {
    const { ui, services } = VIL;
    const cmp = services.analytics.compareModels();
    const best = cmp.binary.reduce((a, b) => (b.accuracy > a.accuracy ? b : a));
    return `<section class="card" aria-labelledby="cmp-h">
      <div class="card-head"><h2 id="cmp-h">${ui.icon('layers')}6 · SVM y KNN: comparación de modelos</h2></div>
      <p class="subtle" style="margin-bottom:12px">Tarea binaria: ¿el pedido requiere revisión (riesgo medio o alto)? Validación cruzada de 5 particiones sobre ${ui.num(cmp.n)} pedidos.</p>
      ${ui.hbars(
        cmp.binary.map((m) => ({
          label: m.name,
          value: m.accuracy * 100,
          valueText: ui.pct(m.accuracy, 1),
          aside: `<span class="subtle">${m.ms.toFixed(0)} ms</span>`,
          tip: `${m.name}\nPrecisión: ${ui.pct(m.accuracy, 1)}\nPor partición: ${m.foldAccuracies.map((a) => ui.pct(a)).join(' · ')}`,
        })),
        { max: 100, ariaLabel: 'Precisión por modelo' }
      )}
      <p class="subtle" style="margin-top:10px">Referencia sin modelo (clase mayoritaria): ${ui.pct(cmp.baseline, 1)}. Mejor modelo: <b>${best.name}</b>. Se mantiene el árbol en producción por su interpretabilidad.</p>
    </section>`;
  }

  views.ai = {
    render() {
      const { ui } = VIL;
      return `
      <div class="page-head">
        <div><h1>Inteligencia artificial</h1><p>Seis algoritmos programados desde cero en JavaScript que se ejecutan en el navegador.</p></div>
        <a class="btn" href="tests.html" target="_blank" rel="noopener">${ui.icon('checkCircle')}Pruebas unitarias</a>
      </div>
      <div class="grid grid-2">
        ${regressionCard()}
        ${routeCard()}
        ${segmentsCard()}
        ${dbscanCard()}
        ${treeCard()}
        ${compareCard()}
      </div>`;
    },
    mount(root, ctx) {
      root.addEventListener('change', (e) => {
        if (e.target.dataset.action === 'product') {
          local.product = e.target.value;
          ctx.app.render();
        }
      });
    },
  };
})();
