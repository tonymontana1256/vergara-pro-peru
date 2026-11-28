/* Pantalla: detalle del producto (imagen, información, caja de compra y "comprados juntos"). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  views.product = {
    render(ctx) {
      const { ui, store, services, data } = VIL;
      const kit = views.kit;
      const p = store.product(ctx.param);
      if (!p) {
        return `<div class="store-page"><div class="empty-state">${ui.icon('search')}<h2>Producto no encontrado</h2><a class="btn-pill" href="#/tienda">Volver a la tienda</a></div></div>`;
      }
      const sold = services.catalog.soldLastMonth(p.id);
      const top = services.catalog.topByCategory()[p.id];
      const bundle = [p, ...services.orders.recommendations([p.id], 2).map((r) => r.product)].filter((q) => q.stock > 0);
      const bundleTotal = bundle.reduce((s, q) => s + q.price, 0);
      const related = services.catalog.related(p.id, 8);
      const cid = kit.customerId(ctx);
      const customer = cid && store.customer(cid);
      const inCart = services.cart.qty(p.id);
      const avail = services.inventory.availability(p);

      return `<div class="store-page">
        <nav class="crumbs" aria-label="Ruta"><a href="#/tienda">Tienda</a> › <a href="#/tienda?cat=${encodeURIComponent(p.category)}">${ui.esc(p.category)}</a> › <span>${ui.esc(p.name)}</span></nav>
        <div class="pdp">
          <div class="pdp-img">${ui.productArt(p, { cls: 'art-lg' })}</div>
          <div class="pdp-info">
            ${p.brand ? `<a class="pdp-brand" href="#/tienda?q=${encodeURIComponent(p.brand)}">Visita la tienda de ${ui.esc(p.brand)}</a>` : ''}
            <h1>${ui.esc(p.brand ? `${p.name} ${p.brand}` : p.name)}</h1>
            <p class="subtle">Marca: <b>${ui.esc(p.brand || '—')}</b> · Categoría: <a href="#/tienda?cat=${encodeURIComponent(p.category)}">${ui.esc(p.category)}</a> · Código ${p.barcode}</p>
            ${top ? `<span class="best-badge best-badge-inline">N.º 1 más vendido en ${ui.esc(top)}</span>` : ''}
            ${ui.boughtLabel(sold) ? `<p class="pcard-bought" style="margin-top:6px">${ui.boughtLabel(sold)}</p>` : ''}
            <hr>
            <div class="pdp-price">${ui.price(p.price, { size: 'price-lg' })}<span class="subtle">${ui.esc(ui.unitPrice(p))}</span></div>
            <p class="subtle">Precio de distribuidor. Sin pedido mínimo.</p>
            <hr>
            <h2 class="pdp-h">Acerca de este producto</h2>
            <ul class="pdp-bullets">${(data.about[p.category] || []).map((b) => `<li>${ui.esc(b)}</li>`).join('')}</ul>
          </div>
          <aside class="buybox" aria-label="Comprar">
            <div>${ui.price(p.price, { size: 'price-md' })}</div>
            <p>Entrega <b>${ui.deliveryText(services.catalog.deliveryDate())}</b>${customer ? ` en <b>${ui.esc(customer.name)}</b>` : ''}</p>
            <p class="subtle">Pida antes de las ${data.params.cutoffHour - 12}:00 p. m.</p>
            <p class="buybox-stock stock-${avail.key}">${avail.key === 'ok' ? 'Disponible' : avail.key === 'bajo' ? `Solo quedan ${p.stock} en stock` : 'No disponible por ahora'}</p>
            ${p.stock > 0 ? `<p class="subtle">${ui.num(p.stock)} unidades en el almacén de Puente Piedra</p>` : ''}
            <div class="buybox-cta">
              ${views.kit.cartControl(p, { big: true })}
              ${
                p.stock > 0
                  ? `<button class="btn-pill btn-pill-lg btn-pill-gold" data-pdp="buy" data-pid="${p.id}">Comprar ahora</button>
                     <div class="quick-add">Agregar por volumen:
                       ${[6, 12, 24].filter((n) => n <= p.stock - inCart).map((n) => `<button class="chip" data-cart="add" data-n="${n}" data-pid="${p.id}">+${n}</button>`).join('')}</div>`
                  : ''
              }
            </div>
            <dl class="buybox-meta">
              <dt>Envía</dt><dd>Distribuidora Vergara</dd>
              <dt>Vende</dt><dd>Distribuidora Vergara S.A.C.</dd>
              <dt>Entrega</dt><dd>Con firma y foto de confirmación</dd>
            </dl>
          </aside>
        </div>

        ${
          bundle.length > 1
            ? `<section class="bundle">
                <h2>Comprados juntos habitualmente</h2>
                <div class="bundle-row">
                  ${bundle.map((q, i) => `${i ? '<span class="bundle-plus" aria-hidden="true">+</span>' : ''}<a class="bundle-item" href="#/producto/${q.id}">${ui.productArt(q)}<span>${ui.esc(q.name)}</span><b>${ui.money(q.price)}</b></a>`).join('')}
                  <div class="bundle-total">
                    <p>Precio total: <b>${ui.money(bundleTotal)}</b></p>
                    <button class="btn-pill" data-cart="add-many" data-pids="${bundle.map((q) => q.id).join(',')}">Agregar los ${bundle.length} al carrito</button>
                    <p class="subtle">${ui.icon('sparkles')} Según ${ui.num(VIL.store.history.orders.length)} pedidos analizados por la IA</p>
                  </div>
                </div>
              </section>`
            : ''
        }
        ${views.kit.row('Productos relacionados', related)}
      </div>`;
    },

    mount(root, ctx) {
      views.kit.bindCart(root, ctx);
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-pdp="buy"]');
        if (!el) return;
        if (!VIL.services.cart.qty(el.dataset.pid)) VIL.services.cart.add(el.dataset.pid, 1);
        VIL.store.save();
        views.cart.startCheckout();
        ctx.app.go('carrito');
      });
    },
  };
})();
