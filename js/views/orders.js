/* Pantalla: Mis pedidos (seguimiento, volver a comprar y notificaciones). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  function longDate(ts) {
    return new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  views.orders = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const cid = views.kit.customerId(ctx);
      const customer = store.customer(cid);
      const list = services.orders.list({ customerId: cid });
      const notifs = services.notifications.forCustomer(cid).slice(0, 8);

      const card = (o) => {
        const eta = services.catalog.deliveryDate(o.createdAt);
        const headline =
          o.status === 'entregado'
            ? `Entregado el ${longDate(o.deliveredAt)}`
            : o.status === 'listo'
            ? `En camino · llega ${ui.deliveryText(eta)}`
            : `Preparando tu pedido · llega ${ui.deliveryText(eta)}`;
        return `<article class="order-card">
          <header class="order-top">
            <div><span>Pedido realizado</span><b>${longDate(o.createdAt)}</b></div>
            <div><span>Total</span><b>${ui.money(o.total)}</b></div>
            <div class="hide-sm"><span>Enviar a</span><b>${ui.esc(customer.name)}</b></div>
            <div class="order-no"><span>Pedido n.º</span><b>#${o.id}</b></div>
          </header>
          <div class="order-body">
            <div>
              <h3 class="${o.status === 'entregado' ? 'ok-text' : ''}">${headline}</h3>
              ${o.delivery && o.status === 'entregado' ? `<p class="subtle">Recibió: ${ui.esc(o.delivery.receiver)}</p>` : ''}
              ${ui.stepper(o.status)}
              <ul class="order-items">${o.items
                .map((it) => {
                  const p = store.product(it.productId);
                  return `<li><a href="#/producto/${p.id}" class="mini-img">${ui.productArt(p)}</a><div><a class="pcard-title" href="#/producto/${p.id}">${ui.esc(p.name)}</a><div class="subtle">${it.qty} × ${ui.money(it.price)}</div></div></li>`;
                })
                .join('')}</ul>
            </div>
            <div class="order-actions">
              ${o.status !== 'entregado' && ctx.can('pedidos.rastrear') ? `<a class="btn-pill btn-pill-gold" href="#/rastreo/${o.id}">${ui.icon('navigation')}Rastrear pedido</a>` : ''}
              ${ctx.can('factura.ver') ? `<a class="btn-pill btn-pill-light" href="#/factura/${o.id}">${ui.icon('receipt')}Ver factura</a>` : ''}
              ${ctx.can('tienda.comprar') ? `<button class="btn-pill btn-pill-light" data-order="again" data-id="${o.id}">${ui.icon('refresh')}Volver a comprar</button>` : ''}
              ${o.delivery && o.delivery.photo ? `<img class="order-photo" src="${o.delivery.photo}" alt="Foto de entrega del pedido #${o.id}">` : ''}
            </div>
          </div>
        </article>`;
      };

      return `<div class="store-page">
        <div class="page-head">
          <div><h1>${ctx.role === 'cliente' ? 'Mis pedidos' : `Pedidos de ${ui.esc(customer.name)}`}</h1>
          <p>${list.length} pedido${list.length === 1 ? '' : 's'} · seguimiento en tiempo real</p></div>
          <a class="btn-pill btn-pill-gold" href="#/tienda">Seguir comprando</a>
        </div>
        <div class="grid grid-main-aside">
          <div class="stack">${list.length ? list.map(card).join('') : `<div class="card empty-state">${ui.icon('box')}<h2>Aún no hay pedidos</h2><a class="btn-pill" href="#/tienda">Ir a la tienda</a></div>`}</div>
          <aside class="stack sticky-aside">
            <section class="card"><h2 class="side-h">${ui.icon('bell')}Notificaciones</h2>
              ${
                notifs.length
                  ? `<ul class="list">${notifs.map((n) => `<li class="notif ${n.read ? '' : 'unread'}">${ui.icon(n.read ? 'bell' : 'sparkles')}<div>${ui.esc(n.text)}<div class="subtle">${ui.ago(n.at)}</div></div></li>`).join('')}</ul>`
                  : '<p class="empty">Sin notificaciones.</p>'
              }
            </section>
            ${ctx.role === 'cliente' ? `<section class="card"><h2 class="side-h">${ui.icon('chat')}¿Dudas con tu pedido?</h2><p class="subtle" style="margin-bottom:10px">El asistente virtual responde al instante.</p><a class="btn-pill btn-pill-sm" href="#/asistente">Abrir asistente</a></section>` : ''}
          </aside>
        </div>
      </div>`;
    },

    mount(root, ctx) {
      const { services, store, ui } = VIL;
      const cid = views.kit.customerId(ctx);
      if (services.notifications.unread(cid)) {
        services.notifications.markRead(cid);
        store.save();
      }
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-order="again"]');
        if (!el) return;
        const o = store.order(el.dataset.id);
        let short = 0;
        o.items.forEach((it) => {
          const want = services.cart.qty(it.productId) + it.qty;
          if (services.cart.add(it.productId, it.qty) < want) short++;
        });
        store.save();
        ui.toast(`Se agregaron los productos del pedido #${o.id} al carrito.`, 'ok');
        if (short) ui.toast('Algunos productos se limitaron al stock disponible.', 'warn');
        ctx.app.go('carrito');
      });
    },
  };
})();
