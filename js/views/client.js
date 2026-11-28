/* Pantalla: Portal de Clientes (nuevo pedido, seguimiento y notificaciones).
 * Mejoras de la validación: stock más visible, filtros rápidos, formulario simple y estados con íconos.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { q: '', cat: 'Todas', onlyAvailable: false };

  function clientId(ctx) {
    const s = VIL.store.state;
    if (ctx.role === 'cliente') return s.session.clientId;
    if (!s.cartClient) s.cartClient = VIL.data.customers[0].id;
    return s.cartClient;
  }

  function cartItems() {
    const cart = VIL.store.state.cart;
    return Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([productId, qty]) => ({ productId, qty, product: VIL.store.product(productId) }));
  }

  function productRow(p, qty) {
    const { ui, services } = VIL;
    const a = services.inventory.availability(p);
    const max = p.stock;
    const alt = a.key === 'agotado' ? services.orders.alternative(p) : null;
    return `<div class="product ${qty > 0 ? 'in-cart' : ''}" data-pid="${p.id}">
      <div>
        <div class="product-name">${ui.esc(p.name)}</div>
        <div class="product-meta">${ui.money(p.price)} · ${ui.esc(p.category)}</div>
      </div>
      <div class="product-stock">
        <div class="row">${ui.badge(a.tone, a.label)}<span class="num"><b>${ui.num(p.stock)}</b> und</span></div>
        ${ui.stockMeter(p.stock, p.reorderPoint, a.tone)}
      </div>
      <div class="qty" role="group" aria-label="Cantidad de ${ui.esc(p.name)}">
        <button data-action="dec" aria-label="Quitar uno" ${qty <= 0 ? 'disabled' : ''}>${ui.icon('minus')}</button>
        <input type="number" inputmode="numeric" min="0" max="${max}" value="${qty}" data-action="qty" id="qty-${p.id}" aria-label="Unidades de ${ui.esc(p.name)}" ${max <= 0 ? 'disabled' : ''}>
        <button data-action="inc" aria-label="Agregar uno" ${qty >= max ? 'disabled' : ''}>${ui.icon('plus')}</button>
        <button class="plus10" data-action="inc10" aria-label="Agregar diez" ${qty >= max ? 'disabled' : ''}>+10</button>
      </div>
      ${alt ? `<div class="product-alt">${ui.icon('info')} Sin stock. Alternativa sugerida: <button class="btn btn-ghost btn-sm" data-action="use-alt" data-alt="${alt.id}">${ui.esc(alt.name)} · ${ui.money(alt.price)}</button></div>` : ''}
    </div>`;
  }

  views.portal = {
    render(ctx) {
      const { ui, store, services, data } = VIL;
      const cid = clientId(ctx);
      const customer = store.customer(cid);
      const cart = store.state.cart;
      const q = services.orders.normalize(local.q);
      const all = store.products();
      const list = all
        .filter((p) => local.cat === 'Todas' || p.category === local.cat)
        .filter((p) => !local.onlyAvailable || p.stock > 0)
        .filter((p) => !q || services.orders.normalize(`${p.name} ${p.category} ${p.keywords.join(' ')}`).includes(q));
      const items = cartItems();
      const total = items.reduce((s, it) => s + it.qty * it.product.price, 0);
      const units = items.reduce((s, it) => s + it.qty, 0);
      const myOrders = services.orders.list({ customerId: cid }).slice(0, 3);
      const notifs = services.notifications.forCustomer(cid).slice(0, 5);
      const recs = services.orders.recommendations(items.map((it) => it.productId), 3);
      const segment = services.analytics.segmentOf(cid);

      const cats = ['Todas', ...data.categories]
        .map((c) => {
          const n = c === 'Todas' ? all.length : all.filter((p) => p.category === c).length;
          return `<button class="chip" data-action="cat" data-cat="${c}" aria-pressed="${local.cat === c}">${c} <b>${n}</b></button>`;
        })
        .join('');

      return `
      <div class="page-head">
        <div>
          <h1>${ctx.role === 'cliente' ? 'Nuevo pedido' : 'Registrar pedido'}</h1>
          <p>${
            ctx.role === 'cliente'
              ? `${ui.esc(customer.name)} · ${ui.esc(customer.district)}`
              : 'Pedido por cuenta del cliente. La disponibilidad se valida en tiempo real.'
          }</p>
        </div>
        ${segment ? ui.badge('brand', `Cliente ${segment}`, 'sparkles') : ''}
      </div>
      <div class="grid grid-main-aside">
        <section class="card" aria-label="Catálogo">
          <div class="toolbar">
            ${
              ctx.role !== 'cliente'
                ? `<label class="field" style="min-width:230px;flex:1">Cliente
                    <select class="select" id="cart-client" data-action="client">
                      ${data.customers.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${ui.esc(c.name)} · ${ui.esc(c.district)}</option>`).join('')}
                    </select></label>`
                : ''
            }
            <label class="search" style="align-self:flex-end"><span class="sr-only">Buscar producto</span>${ui.icon('search')}
              <input class="input" id="product-search" type="search" placeholder="Buscar producto (ej. arroz, aceite…)" value="${ui.esc(local.q)}" data-action="search" autocomplete="off">
            </label>
          </div>
          <div class="toolbar">
            <div class="chips" role="group" aria-label="Filtrar por categoría">${cats}</div>
            <button class="chip" data-action="only-available" aria-pressed="${local.onlyAvailable}">${ui.icon('check')}Solo disponibles</button>
          </div>
          <div class="product-list">
            ${list.length ? list.map((p) => productRow(p, cart[p.id] || 0)).join('') : `<div class="empty">No hay productos que coincidan con "${ui.esc(local.q)}".</div>`}
          </div>
        </section>

        <aside class="stack sticky-aside">
          <section class="card" aria-labelledby="sum-title">
            <div class="card-head"><h2 id="sum-title">${ui.icon('cart')}Resumen</h2>${units ? `<button class="btn btn-ghost btn-sm" data-action="clear">${ui.icon('trash')}Vaciar</button>` : ''}</div>
            ${
              items.length
                ? `<ul class="cart-lines">${items
                    .map((it) => `<li><span>${it.qty}× ${ui.esc(it.product.name)}</span><span class="num">${ui.money(it.qty * it.product.price)}</span></li>`)
                    .join('')}</ul>`
                : '<p class="muted" style="margin-bottom:12px">Agregue productos con los botones + o escriba la cantidad.</p>'
            }
            <div class="summary-total"><span class="muted">Ítems: <b class="num">${units}</b></span><strong class="num">${ui.money(total)}</strong></div>
            <button class="btn btn-primary btn-block" data-action="confirm" ${units ? '' : 'disabled'}>${ui.icon('check')}Confirmar pedido</button>
            ${
              recs.length
                ? `<div style="margin-top:14px"><p class="subtle" style="display:flex;gap:6px;align-items:center;margin-bottom:8px">${ui.icon('sparkles')}Suelen comprarse juntos</p>
                    <div class="chips">${recs
                      .map((r) => `<button class="chip" data-action="add-rec" data-pid="${r.product.id}" data-tip="${ui.esc(`${Math.round(r.confidence * 100)} % de los pedidos con estos productos también lo incluyen`)}">${ui.icon('plus')}${ui.esc(r.product.name)}</button>`)
                      .join('')}</div></div>`
                : ''
            }
          </section>

          <section class="card" aria-labelledby="orders-title">
            <div class="card-head"><h2 id="orders-title">${ui.icon('box')}${ctx.role === 'cliente' ? 'Mis pedidos' : 'Pedidos del cliente'}</h2></div>
            ${
              myOrders.length
                ? `<ul class="list">${myOrders
                    .map(
                      (o) => `<li><div class="list-row"><b>#${o.id} · ${ui.money(o.total)}</b>${ui.statusBadge(o.status)}</div>
                      <div class="subtle">${ui.esc(services.orders.summary(o))}</div>${ui.stepper(o.status)}</li>`
                    )
                    .join('')}</ul>`
                : '<p class="empty">Aún no hay pedidos.</p>'
            }
          </section>

          <section class="card" aria-labelledby="notif-title">
            <div class="card-head"><h2 id="notif-title">${ui.icon('bell')}Notificaciones</h2></div>
            ${
              notifs.length
                ? `<ul class="list">${notifs
                    .map((n) => `<li class="notif ${n.read ? '' : 'unread'}">${ui.icon(n.read ? 'bell' : 'sparkles')}<div>${ui.esc(n.text)}<div class="subtle">${ui.ago(n.at)}</div></div></li>`)
                    .join('')}</ul>`
                : '<p class="empty">Sin notificaciones.</p>'
            }
          </section>
        </aside>
      </div>`;
    },

    mount(root, ctx) {
      const { store, services, ui } = VIL;
      const cart = store.state.cart;
      const cid = clientId(ctx);
      const setQty = (pid, qty) => {
        const p = store.product(pid);
        const v = Math.max(0, Math.min(p.stock, Math.trunc(Number(qty) || 0)));
        if (v > 0) cart[pid] = v;
        else delete cart[pid];
        store.commit();
      };

      // al ver las notificaciones se marcan como leídas (sin volver a dibujar)
      if (services.notifications.unread(cid)) {
        services.notifications.markRead(cid);
        store.save();
      }

      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        const pid = el.closest('[data-pid]') && el.closest('[data-pid]').dataset.pid;
        switch (el.dataset.action) {
          case 'inc':
            return setQty(pid, (cart[pid] || 0) + 1);
          case 'dec':
            return setQty(pid, (cart[pid] || 0) - 1);
          case 'inc10':
            return setQty(pid, (cart[pid] || 0) + 10);
          case 'add-rec':
            ui.toast(`${store.product(el.dataset.pid).name} agregado al pedido.`, 'ok');
            return setQty(el.dataset.pid, (cart[el.dataset.pid] || 0) + 1);
          case 'use-alt':
            local.q = '';
            return setQty(el.dataset.alt, (cart[el.dataset.alt] || 0) + 1);
          case 'cat':
            local.cat = el.dataset.cat;
            return ctx.app.render();
          case 'only-available':
            local.onlyAvailable = !local.onlyAvailable;
            return ctx.app.render();
          case 'clear':
            Object.keys(cart).forEach((k) => delete cart[k]);
            return store.commit();
          case 'confirm':
            try {
              const items = Object.entries(cart).map(([productId, qty]) => ({ productId, qty }));
              const { order, crossed } = services.orders.create(cid, items, ctx.role);
              Object.keys(cart).forEach((k) => delete cart[k]);
              store.commit();
              ui.toast(`Pedido #${order.id} confirmado por ${ui.money(order.total)}. Se notificó al cliente.`, 'ok');
              crossed.forEach((p) => ui.toast(`${p.name} quedó en ${p.stock} und (bajo el punto de reorden). Se alertó a almacén.`, 'warn'));
            } catch (err) {
              ui.toast(err.message, 'danger');
            }
            return;
          default:
        }
      });

      root.addEventListener('change', (e) => {
        const el = e.target;
        if (el.dataset.action === 'qty') setQty(el.closest('[data-pid]').dataset.pid, el.value);
        if (el.dataset.action === 'client') {
          store.state.cartClient = el.value;
          store.commit();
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
