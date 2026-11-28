/* Pantalla: carrito, revisión y confirmación del pedido. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { review: false };

  views.cart = {
    startCheckout() {
      local.review = true;
    },

    render(ctx) {
      const { ui, store, services, data } = VIL;
      const kit = views.kit;
      const items = services.cart.items();
      const count = services.cart.count();
      const total = services.cart.total();
      const cid = kit.customerId(ctx);
      const customer = cid && store.customer(cid);
      const recs = services.orders.recommendations(items.map((it) => it.productId), 4).map((r) => r.product);
      if (!items.length) local.review = false;

      const lines = items
        .map(
          (it) => `<li class="cart-line" data-pid="${it.productId}">
            <a class="cart-img" href="#/producto/${it.productId}">${ui.productArt(it.product)}</a>
            <div class="cart-info">
              <a class="pcard-title" href="#/producto/${it.productId}">${ui.esc(it.product.name)}</a>
              <div class="pcard-stock">${kit.stockLine(it.product)}</div>
              <div class="subtle">Entrega ${ui.deliveryText(services.catalog.deliveryDate())}</div>
              <div class="cart-actions">${kit.cartControl(it.product)}<span class="sep" aria-hidden="true">|</span>
                <button class="linkish" data-cart="remove" data-pid="${it.productId}">Eliminar</button></div>
            </div>
            <div class="cart-price"><b>${ui.money(it.qty * it.product.price)}</b><span class="subtle">${it.qty} × ${ui.money(it.product.price)}</span></div>
          </li>`
        )
        .join('');

      let box;
      if (!items.length) box = '';
      else if (!local.review) {
        box = `<aside class="buybox checkout-box">
          <p class="subtotal">Subtotal (${count} producto${count === 1 ? '' : 's'}): <b>${ui.money(total)}</b></p>
          <p class="subtle">${ui.icon('checkCircle')} Stock validado en tiempo real</p>
          <button class="btn-pill btn-pill-lg btn-pill-gold" data-checkout="start">${ctx.role ? 'Proceder al pedido' : 'Identifícate para pedir'}</button>
        </aside>`;
      } else {
        const blocked = !['cliente', 'ventas'].includes(ctx.role);
        box = `<aside class="buybox checkout-box review">
          <h2>Revisa tu pedido</h2>
          <dl class="review-list">
            <dt>Entregar en</dt><dd><b>${customer ? ui.esc(customer.name) : '—'}</b><br><span class="subtle">${customer ? ui.esc(customer.district) + ', Lima' : ''}</span></dd>
            <dt>Entrega estimada</dt><dd><b class="ok-text">${ui.deliveryText(services.catalog.deliveryDate())}</b></dd>
            <dt>Productos</dt><dd>${count} unidades</dd>
          </dl>
          <p class="order-total">Total del pedido: <b>${ui.money(total)}</b></p>
          ${
            blocked
              ? `<p class="subtle">Solo los roles Cliente y Ventas pueden confirmar pedidos.</p>`
              : `<button class="btn-pill btn-pill-lg" data-checkout="confirm">${ui.icon('check')}Confirmar pedido</button>`
          }
          <button class="linkish" data-checkout="back">Seguir editando el carrito</button>
          <p class="subtle" style="margin-top:8px">Al confirmar se descuenta el stock y recibirá notificaciones cuando el pedido se prepare y se entregue.</p>
        </aside>`;
      }

      return `<div class="store-page">
        <div class="cart-layout">
          <section class="card cart-card" aria-labelledby="cart-h">
            <div class="cart-head"><h1 id="cart-h">Carrito</h1>${items.length ? `<span class="subtle">Precio</span>` : ''}</div>
            ${
              items.length
                ? `<ul class="cart-list">${lines}</ul><p class="subtotal right">Subtotal (${count} producto${count === 1 ? '' : 's'}): <b>${ui.money(total)}</b></p>`
                : `<div class="empty-state">${ui.icon('cart')}<h2>Tu carrito de Vergara está vacío</h2><p>Explora los productos con stock disponible para tu bodega.</p><a class="btn-pill" href="#/tienda">Ver productos</a></div>`
            }
          </section>
          <div class="stack">
            ${box}
            ${
              recs.length
                ? `<section class="card"><h2 class="side-h">${ui.icon('sparkles')}Suelen comprarse con tu carrito</h2>
                    <ul class="mini-list">${recs
                      .map(
                        (p) => `<li><a href="#/producto/${p.id}" class="mini-img">${ui.productArt(p)}</a><div><a class="pcard-title" href="#/producto/${p.id}">${ui.esc(p.name)}</a>
                        <div>${ui.price(p.price)}</div><button class="btn-pill btn-pill-sm" data-cart="add" data-pid="${p.id}">Agregar</button></div></li>`
                      )
                      .join('')}</ul></section>`
                : ''
            }
          </div>
        </div>
        <p class="subtle" style="margin-top:14px">Los precios y la disponibilidad se validan al confirmar. Reparto de ${data.params.deliveryHours}.</p>
      </div>`;
    },

    mount(root, ctx) {
      const { services, ui, store } = VIL;
      views.kit.bindCart(root, ctx);
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-checkout]');
        if (!el) return;
        const action = el.dataset.checkout;
        if (action === 'start') {
          if (!ctx.role) {
            ctx.app.returnTo = '#/carrito';
            local.review = true;
            ui.toast('Identifícate como cliente para confirmar tu pedido.', 'info');
            return ctx.app.go('login');
          }
          local.review = true;
          return ctx.app.render();
        }
        if (action === 'back') {
          local.review = false;
          return ctx.app.render();
        }
        if (action === 'confirm') {
          try {
            const cid = views.kit.customerId(ctx);
            const items = services.cart.items().map((it) => ({ productId: it.productId, qty: it.qty }));
            const { order, crossed } = services.orders.create(cid, items, ctx.role);
            services.cart.clear();
            local.review = false;
            store.save();
            ui.toast(`¡Gracias! Pedido #${order.id} confirmado por ${ui.money(order.total)}.`, 'ok');
            if (ctx.role !== 'cliente') crossed.forEach((p) => ui.toast(`${p.name} quedó en ${p.stock} und (bajo el punto de reorden). Se alertó a almacén.`, 'warn'));
            ctx.app.go('pedidos');
          } catch (err) {
            ui.toast(err.message, 'danger');
          }
        }
      });
    },
  };
})();
