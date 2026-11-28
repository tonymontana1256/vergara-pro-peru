/* Pantalla: rastrear pedido con Google Maps (estado, hora estimada, posición del repartidor). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  let refresh = null;

  views.tracking = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const order = store.order(ctx.param);
      const t = services.tracking.order(order);
      const c = t.customer;
      const events = services.notifications.forCustomer(order.customerId).filter((n) => n.orderId === order.id);
      let headline;
      let detail;
      if (t.stage === 'entregado') {
        headline = `Entregado ${ui.ago(order.deliveredAt)}`;
        detail = `Recibió ${ui.esc(order.delivery ? order.delivery.receiver : '—')} · confirmado con firma y foto.`;
      } else if (t.stage === 'pendiente') {
        headline = `Llega ${ui.deliveryText(t.eta)}`;
        detail = 'Su pedido se está preparando en el almacén de Puente Piedra.';
      } else {
        headline = `Llega hoy, aprox. a las ${ui.time(t.eta)}`;
        detail = t.stopsBefore ? `El repartidor tiene ${t.stopsBefore} parada(s) antes de la suya · faltan ${ui.km(t.kmToGo)}.` : `¡Su pedido es la siguiente parada! · faltan ${ui.km(t.kmToGo)}.`;
      }

      return `<div class="store-page">
        <nav class="crumbs" aria-label="Ruta"><a href="#/pedidos">Pedidos</a> › <span>Rastrear pedido #${order.id}</span></nav>
        <div class="track">
          <section class="track-map card card-flush">
            <iframe title="Mapa de Google con la ruta del pedido #${order.id}" src="${t.embed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
            <div class="track-map-bar">
              <span>${ui.icon(t.stage === 'ruta' && t.truck.source === 'gps' ? 'navigation' : 'pin')}${
                t.stage === 'ruta' ? `${ui.esc(t.truck.label)}${t.truck.source === 'gps' ? ` · precisión ±${t.truck.accuracy} m · ${ui.ago(t.truck.at)}` : ''}` : t.stage === 'pendiente' ? 'Ruta prevista desde el almacén' : ui.esc(c.name)
              }</span>
              <a class="btn-pill btn-pill-sm" href="${t.open}" target="_blank" rel="noopener">${ui.icon('external')}Abrir en Google Maps</a>
            </div>
          </section>
          <aside class="stack">
            <section class="card track-status">
              <p class="subtle">Pedido #${order.id} · ${ui.esc(c.name)}</p>
              <h1 class="${t.stage === 'entregado' ? 'ok-text' : ''}">${headline}</h1>
              <p>${detail}</p>
              ${ui.stepper(order.status)}
              ${
                t.stage === 'ruta'
                  ? `<div class="metric-row" style="margin-top:14px">
                      <div class="metric"><span>Parada</span><strong>${t.seq} de ${t.totalStops}</strong></div>
                      <div class="metric"><span>Distancia</span><strong>${ui.km(t.kmToGo)}</strong></div>
                      <div class="metric"><span>Tiempo aprox.</span><strong>${Math.round(t.minutes)} min</strong></div>
                    </div>
                    <p class="subtle">${ui.icon('sparkles')} Orden de paradas optimizado con A*. ${t.truck.source === 'gps' ? 'Ubicación por GPS del repartidor.' : 'Cuando el repartidor comparta su GPS verá su ubicación en vivo.'}</p>`
                  : ''
              }
              ${order.delivery && order.delivery.photo ? `<img class="order-photo" src="${order.delivery.photo}" alt="Foto de entrega" style="margin-top:12px">` : ''}
            </section>
            <section class="card"><h2 class="side-h">${ui.icon('clock')}Historial del pedido</h2>
              <ol class="timeline">${events
                .slice()
                .reverse()
                .map((n) => `<li><span class="tl-dot"></span><div><b>${ui.time(n.at)}</b> · ${ui.esc(n.text)}</div></li>`)
                .join('')}</ol>
            </section>
            <div class="chips">
              ${services.auth.can('factura.ver') ? `<a class="btn-pill btn-pill-light" href="#/factura/${order.id}">${ui.icon('receipt')}Ver factura</a>` : ''}
              ${ctx.role === 'cliente' ? `<a class="btn-pill btn-pill-light" href="#/asistente">${ui.icon('chat')}Preguntar al asistente</a>` : ''}
            </div>
          </aside>
        </div>
      </div>`;
    },

    mount(root, ctx) {
      clearInterval(refresh);
      const order = VIL.store.order(ctx.param);
      let last = VIL.services.tracking.order(order).embed;
      // si cambia la posición del repartidor (GPS) o el estado, se actualiza el mapa
      refresh = setInterval(() => {
        if (!location.hash.startsWith(`#/rastreo/${ctx.param}`)) return clearInterval(refresh);
        const now = VIL.services.tracking.order(VIL.store.order(ctx.param)).embed;
        if (now !== last) {
          last = now;
          ctx.app.render();
        }
      }, 20000);
    },
  };
})();
