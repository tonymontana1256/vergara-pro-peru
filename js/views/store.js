/* Pantalla: Tienda Vergara (inicio, búsqueda y resultados) + herramientas compartidas de la tienda. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { avail: false, price: 'all', sort: 'destacados' };

  const PRICE_RANGES = {
    all: { label: 'Todos los precios', test: () => true },
    p5: { label: 'Hasta S/ 5', test: (v) => v <= 5 },
    p10: { label: 'S/ 5 a S/ 10', test: (v) => v > 5 && v <= 10 },
    p20: { label: 'S/ 10 a S/ 20', test: (v) => v > 10 && v <= 20 },
    p99: { label: 'Más de S/ 20', test: (v) => v > 20 },
  };
  const SORTS = {
    destacados: 'Destacados',
    vendidos: 'Más vendidos',
    asc: 'Precio: menor a mayor',
    desc: 'Precio: mayor a menor',
  };

  /* ---------- Herramientas compartidas (tarjetas, carrito) ---------- */
  const kit = {
    customerId(ctx) {
      const s = VIL.store.state;
      if (ctx.role === 'cliente') return s.session.clientId;
      if (VIL.services.auth && VIL.services.auth.can('tienda.comprar')) {
        if (!s.cartClient) s.cartClient = VIL.data.customers[0].id;
        return s.cartClient;
      }
      return null;
    },

    stockLine(p) {
      const { ui } = VIL;
      if (p.stock <= 0) return `<span class="stock-out">${ui.icon('alertCircle')}No disponible por ahora</span>`;
      if (p.stock <= p.reorderPoint) return `<span class="stock-low">${ui.icon('alert')}Solo quedan ${ui.num(p.stock)} en stock</span>`;
      return `<span class="stock-ok">${ui.icon('checkCircle')}Disponible · ${ui.num(p.stock)} und</span>`;
    },

    cartControl(p, { big = false } = {}) {
      const { ui, services } = VIL;
      const q = services.cart.qty(p.id);
      if (p.stock <= 0) return `<button class="btn-pill btn-pill-muted ${big ? 'btn-pill-lg' : ''}" disabled>Agotado</button>`;
      if (!q) return `<button class="btn-pill ${big ? 'btn-pill-lg' : ''}" data-cart="add" data-pid="${p.id}">${ui.icon('cart')}Agregar al carrito</button>`;
      return `<div class="pill-stepper ${big ? 'btn-pill-lg' : ''}" role="group" aria-label="Cantidad de ${ui.esc(p.name)} en el carrito">
        <button data-cart="dec" data-pid="${p.id}" aria-label="${q === 1 ? 'Quitar del carrito' : 'Quitar uno'}">${ui.icon(q === 1 ? 'trash' : 'minus')}</button>
        <input type="number" inputmode="numeric" min="0" max="${p.stock}" value="${q}" data-cart="set" data-pid="${p.id}" id="cq-${p.id}${big ? '-b' : ''}" aria-label="Unidades">
        <button data-cart="inc" data-pid="${p.id}" aria-label="Agregar uno" ${q >= p.stock ? 'disabled' : ''}>${ui.icon('plus')}</button>
      </div>`;
    },

    card(p, { top = null } = {}) {
      const { ui, services } = VIL;
      const bought = ui.boughtLabel(services.catalog.soldLastMonth(p.id));
      return `<article class="pcard" data-pid="${p.id}">
        <a class="pcard-img" href="#/producto/${p.id}" tabindex="-1" aria-hidden="true">${ui.productArt(p)}</a>
        ${top ? `<span class="best-badge">N.º 1 en ${ui.esc(top)}</span>` : ''}
        <div class="pcard-body">
          ${p.brand ? `<a class="pcard-brand" href="#/tienda?q=${encodeURIComponent(p.brand)}">${ui.esc(p.brand)}</a>` : ''}
          <a class="pcard-title" href="#/producto/${p.id}">${ui.esc(p.name)}</a>
          ${bought ? `<div class="pcard-bought">${bought}</div>` : ''}
          <div class="pcard-price">${ui.price(p.price)}<span class="unit-price">${ui.unitPrice(p)}</span></div>
          <div class="pcard-ship">Entrega <b>${ui.deliveryText(services.catalog.deliveryDate())}</b></div>
          <div class="pcard-stock">${this.stockLine(p)}</div>
          <div class="pcard-cta">${this.cartControl(p)}</div>
        </div>
      </article>`;
    },

    row(title, products, { link = '', note = '' } = {}) {
      if (!products.length) return '';
      const tops = VIL.services.catalog.topByCategory();
      return `<section class="shelf">
        <div class="shelf-head"><h2>${title}</h2>${note ? `<span class="subtle">${note}</span>` : ''}${link ? `<a href="${link}">Ver más</a>` : ''}</div>
        <div class="shelf-row">${products.map((p) => this.card(p, { top: tops[p.id] })).join('')}</div>
      </section>`;
    },

    /** Maneja los botones del carrito en cualquier pantalla de la tienda. */
    bindCart(root, ctx) {
      const { services, ui, store } = VIL;
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-cart]');
        if (!el || el.tagName === 'INPUT') return;
        const pid = el.dataset.pid;
        const p = store.product(pid);
        if (el.dataset.cart === 'add') {
          services.cart.add(pid, Number(el.dataset.n) || 1);
          ui.toast(`Agregado al carrito: ${p.name}. Subtotal ${ui.money(services.cart.total())}.`, 'ok');
        }
        if (el.dataset.cart === 'inc') services.cart.add(pid, 1);
        if (el.dataset.cart === 'dec') services.cart.add(pid, -1);
        if (el.dataset.cart === 'remove') services.cart.remove(pid);
        if (el.dataset.cart === 'add-many') {
          el.dataset.pids.split(',').forEach((id) => services.cart.add(id, 1));
          ui.toast('Se agregaron los productos al carrito.', 'ok');
        }
        store.commit();
      });
      root.addEventListener('change', (e) => {
        const el = e.target;
        if (el.dataset.cart !== 'set') return;
        const want = Math.trunc(Number(el.value) || 0);
        const got = services.cart.set(el.dataset.pid, want);
        if (got < want) ui.toast(`Solo hay ${got} unidades disponibles de ${store.product(el.dataset.pid).name}.`, 'warn');
        store.commit();
      });
    },
  };
  views.kit = kit;

  /* ---------- Inicio de la tienda ---------- */
  function tile(title, ids, link) {
    const { ui, store } = VIL;
    const ps = ids.map((id) => (typeof id === 'string' ? store.product(id) : id)).filter(Boolean).slice(0, 4);
    return `<section class="tile">
      <h2>${title}</h2>
      <div class="tile-grid">${ps
        .map((p) => `<a href="#/producto/${p.id}" class="tile-item"><span class="tile-img">${ui.productArt(p)}</span><span><b class="tile-brand">${ui.esc(p.brand || '')}</b> ${ui.esc(p.name)}</span></a>`)
        .join('')}</div>
      <a class="tile-link" href="${link}">Ver más</a>
    </section>`;
  }

  function home(ctx) {
    const { ui, services, data } = VIL;
    const cid = kit.customerId(ctx);
    const usual = services.catalog.usualFor(cid, 4);
    const best = services.catalog.bestSellers(10);
    const recs = services.catalog.recommendedFor(cid, 8);
    const hero = ['P01', 'P02', 'P11', 'P05'].map((id) => VIL.store.product(id));
    return `
    <div class="hero">
      <div class="hero-inner">
        <div class="hero-copy">
          <span class="hero-kicker">${ui.icon('truck')}Distribuidora Vergara · Lima Norte</span>
          <h1>Todo para tu bodega,<br>al día siguiente</h1>
          <p>Stock en tiempo real y precios de distribuidor. Pide antes de las ${data.params.cutoffHour - 12}:00 p. m. y recíbelo ${ui.deliveryText(services.catalog.deliveryDate())}</p>
          <a class="btn-pill btn-pill-lg btn-pill-gold" href="#/tienda?sort=vendidos">Ver lo más vendido</a>
        </div>
        <div class="hero-art" aria-hidden="true">${hero.map((p, i) => `<span class="hero-p hero-p${i}">${ui.productArt(p)}</span>`).join('')}</div>
      </div>
    </div>
    <div class="tiles">
      ${usual.length ? tile('Comprar de nuevo', usual, '#/pedidos') : tile('Lo más vendido', best, '#/tienda?sort=vendidos')}
      ${tile('Abarrotes esenciales', ['P01', 'P02', 'P03', 'P04'], '#/tienda?cat=Abarrotes')}
      ${tile('Para el desayuno', ['P05', 'P07', 'P16', 'P10'], '#/tienda?q=desayuno')}
      ${tile('Bebidas, limpieza y cuidado', ['P11', 'P12', 'P13', 'P15'], '#/tienda?cat=Bebidas')}
    </div>
    ${kit.row('Lo más vendido en Lima Norte', best, { link: '#/tienda?sort=vendidos', note: 'según las ventas del último mes' })}
    ${recs.length ? kit.row(`${ui.icon('sparkles')} Recomendado para tu bodega`, recs, { note: 'Inteligencia artificial · productos que suelen comprarse con tu canasta habitual' }) : ''}
    <section class="shelf">
      <div class="shelf-head"><h2>Todos los productos</h2><a href="#/tienda?sort=destacados">Ver con filtros</a></div>
      <div class="pgrid">${VIL.store.products().map((p) => kit.card(p, { top: services.catalog.topByCategory()[p.id] })).join('')}</div>
    </section>`;
  }

  /* ---------- Resultados de búsqueda ---------- */
  const SYNONYMS = { desayuno: ['P05', 'P07', 'P16', 'P10'] };

  function results(ctx) {
    const { ui, services, data, store } = VIL;
    const q = ctx.query.q || '';
    const cat = ctx.query.cat || '';
    const sort = ctx.query.sort || local.sort;
    const nq = services.orders.normalize(q);
    let list = store.products().filter((p) => {
      if (cat && p.category !== cat) return false;
      if (!nq) return true;
      if (SYNONYMS[nq]) return SYNONYMS[nq].includes(p.id);
      return services.orders.normalize(`${p.brand || ''} ${p.name} ${p.category} ${p.keywords.join(' ')} ${p.barcode}`).includes(nq);
    });
    list = list.filter((p) => (!local.avail || p.stock > 0) && PRICE_RANGES[local.price].test(p.price));
    const sold = (p) => services.catalog.soldLastMonth(p.id);
    if (sort === 'vendidos') list.sort((a, b) => sold(b) - sold(a));
    if (sort === 'asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'desc') list.sort((a, b) => b.price - a.price);
    const tops = services.catalog.topByCategory();
    const base = (extra) => {
      const params = new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { cat } : {}), ...extra });
      return `#/tienda?${params.toString()}`;
    };

    return `
    <div class="results-bar">
      <span>${list.length} resultado${list.length === 1 ? '' : 's'}${q ? ` para <b class="q">"${ui.esc(q)}"</b>` : ''}${cat ? ` en <b>${ui.esc(cat)}</b>` : ''}</span>
      <label class="sort">Ordenar por:
        <select class="select" id="sort-select" data-store="sort">${Object.entries(SORTS)
          .map(([k, v]) => `<option value="${k}" ${k === sort ? 'selected' : ''}>${v}</option>`)
          .join('')}</select></label>
    </div>
    <div class="results">
      <aside class="filters" aria-label="Filtros">
        <h3>Categoría</h3>
        <ul>
          <li><a href="${q ? `#/tienda?q=${encodeURIComponent(q)}` : '#/tienda?sort=destacados'}" ${!cat ? 'aria-current="true"' : ''}>Todas</a></li>
          ${data.categories.map((c) => `<li><a href="#/tienda?cat=${encodeURIComponent(c)}${q ? `&q=${encodeURIComponent(q)}` : ''}" ${cat === c ? 'aria-current="true"' : ''}>${c}</a></li>`).join('')}
        </ul>
        <h3>Disponibilidad</h3>
        <label class="check"><input type="checkbox" data-store="avail" ${local.avail ? 'checked' : ''}> Solo con stock</label>
        <h3>Precio</h3>
        <ul>${Object.entries(PRICE_RANGES)
          .map(([k, r]) => `<li><button class="linkish" data-store="price" data-v="${k}" aria-pressed="${local.price === k}">${r.label}</button></li>`)
          .join('')}</ul>
        <h3>Entrega</h3>
        <p class="subtle">${ui.icon('truck')} Reparto de ${data.params.deliveryHours}</p>
      </aside>
      <div>
        ${
          list.length
            ? `<div class="pgrid">${list.map((p) => kit.card(p, { top: tops[p.id] })).join('')}</div>`
            : `<div class="empty-state">${ui.icon('search')}<h2>No encontramos "${ui.esc(q)}"</h2><p>Revise la ortografía o pruebe con otra palabra (arroz, aceite, leche…).</p><a class="btn-pill" href="#/tienda">Volver a la tienda</a></div>`
        }
        ${list.length < 5 ? kit.row('También te puede interesar', services.catalog.bestSellers(10).filter((p) => !list.some((x) => x.id === p.id))) : ''}
      </div>
    </div>`;
  }

  views.store = {
    render(ctx) {
      const { q, cat, sort } = ctx.query;
      return q || cat || sort ? results(ctx) : home(ctx);
    },
    mount(root, ctx) {
      kit.bindCart(root, ctx);
      root.addEventListener('change', (e) => {
        const el = e.target;
        if (el.dataset.store === 'avail') {
          local.avail = el.checked;
          ctx.app.render();
        }
        if (el.dataset.store === 'sort') {
          local.sort = el.value;
          const params = new URLSearchParams(location.hash.split('?')[1] || '');
          params.set('sort', el.value);
          location.hash = `#/tienda?${params.toString()}`;
        }
      });
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-store="price"]');
        if (!el) return;
        local.price = el.dataset.v;
        ctx.app.render();
      });
    },
  };
})();
