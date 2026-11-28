/* Cabecera estilo tienda en línea, menú por rol, control de acceso, rutas y tema claro/oscuro. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const THEME_KEY = 'vergara-il:theme';

  const screens = {
    tienda: { label: 'Tienda', icon: 'cart', view: () => VIL.views.store },
    producto: { label: 'Producto', icon: 'tag', view: () => VIL.views.product },
    carrito: { label: 'Carrito', icon: 'cart', view: () => VIL.views.cart },
    pedidos: { label: 'Mis pedidos', icon: 'box', view: () => VIL.views.orders },
    asistente: { label: 'Asistente', icon: 'chat', view: () => VIL.views.assistant },
    ventas: { label: 'Panel de ventas', icon: 'tag', view: () => VIL.views.sales },
    almacen: { label: 'Almacén', icon: 'warehouse', view: () => VIL.views.warehouse },
    distribucion: { label: 'Distribución', icon: 'truck', view: () => VIL.views.delivery },
    dashboard: { label: 'Dashboard', icon: 'chart', view: () => VIL.views.dashboard },
    ia: { label: 'Inteligencia artificial', icon: 'sparkles', view: () => VIL.views.ai },
  };
  const GUEST = ['tienda', 'producto', 'carrito'];
  const STORE_SCREENS = new Set(['tienda', 'producto', 'carrito', 'pedidos', 'asistente']);

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const [name, param] = path.split('/');
    return {
      name: decodeURIComponent(name || ''),
      param: param ? decodeURIComponent(param) : null,
      query: Object.fromEntries(new URLSearchParams(qs || '')),
    };
  }

  const app = {
    screens,
    returnTo: null,

    init() {
      VIL.store.init();
      this.applyTheme(VIL.services.storage.get(THEME_KEY));
      VIL.ui.installTooltips();
      VIL.store.subscribe(() => this.render());
      window.addEventListener('hashchange', () => {
        this.render();
        window.scrollTo(0, 0);
      });
      document.addEventListener('click', (e) => {
        // cierra el menú de cuenta al hacer clic fuera
        if (!e.target.closest('.hdr-account')) document.querySelectorAll('.hdr-menu').forEach((m) => (m.hidden = true));
      });
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (!VIL.services.storage.get(THEME_KEY)) this.applyTheme(null);
        });
      }
      this.render();
    },

    get session() {
      return VIL.store.state.session;
    },

    allowed(role) {
      if (!role) return GUEST;
      const s = VIL.data.roles[role].screens.slice();
      if (s.includes('tienda')) s.push('producto', 'carrito');
      return s;
    },

    home(role) {
      return role ? VIL.data.roles[role].screens[0] : 'tienda';
    },

    go(path) {
      location.hash = `#/${path}`;
    },

    login(role, clientId = null) {
      this.session.role = role;
      this.session.clientId = role === 'cliente' ? clientId : null;
      VIL.store.save();
      let target = `#/${this.home(role)}`;
      if (this.returnTo && this.allowed(role).includes(this.returnTo.replace(/^#\/?/, '').split(/[/?]/)[0])) target = this.returnTo;
      this.returnTo = null;
      const who = role === 'cliente' ? VIL.store.customer(clientId).name : VIL.data.roles[role].label;
      VIL.ui.toast(`Hola, ${who}.`, 'ok');
      if (location.hash === target) this.render();
      else location.hash = target;
    },

    logout() {
      this.session.role = null;
      this.session.clientId = null;
      VIL.store.save();
      this.go('login');
    },

    applyTheme(theme) {
      const dark = theme ? theme === 'dark' : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    },

    toggleTheme() {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      VIL.services.storage.set(THEME_KEY, next);
      this.applyTheme(next);
      this.render();
    },

    /* ---------- Cabecera ---------- */
    header(route) {
      const { ui, store, data, services } = VIL;
      const role = this.session.role;
      const storeRole = !role || this.allowed(role).includes('tienda');
      const cid = VIL.views.kit.customerId({ role });
      const customer = cid && store.customer(cid);
      const name = role === 'cliente' ? customer.name : role ? data.roles[role].label : null;
      const unread = cid ? services.notifications.unread(cid) : 0;
      const count = services.cart.count();
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';

      let deliver = '';
      if (role === 'cliente') {
        deliver = `<div class="hdr-deliver">${ui.icon('pin')}<span><small>Entregar en</small><b>${ui.esc(customer.name)}</b></span></div>`;
      } else if (role === 'ventas') {
        deliver = `<label class="hdr-deliver">${ui.icon('pin')}<span><small>Comprando para</small>
          <select id="hdr-client" data-app="client">${data.customers.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${ui.esc(c.name)}</option>`).join('')}</select></span></label>`;
      } else if (!role) {
        deliver = `<a class="hdr-deliver" href="#/login">${ui.icon('pin')}<span><small>Hola</small><b>Elige tu bodega</b></span></a>`;
      }

      const q = route.name === 'tienda' ? route.query.q || '' : '';
      const cat = route.name === 'tienda' ? route.query.cat || '' : '';
      const search = storeRole
        ? `<form class="hdr-search" role="search" data-app="search">
            <label class="sr-only" for="hdr-cat">Categoría</label>
            <select id="hdr-cat"><option value="">Todas</option>${data.categories.map((c) => `<option ${c === cat ? 'selected' : ''}>${c}</option>`).join('')}</select>
            <label class="sr-only" for="hdr-q">Buscar en Vergara</label>
            <input id="hdr-q" type="search" placeholder="Buscar en Vergara: arroz, aceite, leche…" value="${ui.esc(q)}" autocomplete="off">
            <button type="submit" aria-label="Buscar">${ui.icon('search')}</button>
          </form>`
        : '<div class="hdr-spacer"></div>';

      const account = role
        ? `<div class="hdr-account">
            <button class="hdr-link" data-app="account" aria-haspopup="true" aria-expanded="false">
              <small>Hola, ${ui.esc(name)}</small><b>Cuenta y rol ${ui.icon('chevron', 'rot90')}</b></button>
            <div class="hdr-menu" hidden role="menu">
              <p class="subtle">Sesión: <b>${data.roles[role].label}</b></p>
              ${this.allowed(role).filter((s) => !['producto', 'carrito'].includes(s)).map((s) => `<a role="menuitem" href="#/${s}">${ui.icon(screens[s].icon)}${screens[s].label}</a>`).join('')}
              <hr>
              <button role="menuitem" data-app="theme">${ui.icon(dark ? 'sun' : 'moon')}Modo ${dark ? 'claro' : 'oscuro'}</button>
              <a role="menuitem" href="#/login">${ui.icon('users')}Cambiar de rol</a>
              <button role="menuitem" data-app="logout">${ui.icon('logout')}Cerrar sesión</button>
            </div>
          </div>`
        : `<a class="hdr-link" href="#/login"><small>Hola, identifícate</small><b>Cuenta y rol</b></a>`;

      const orders =
        role === 'cliente' || role === 'ventas'
          ? `<a class="hdr-link hide-md" href="#/pedidos"><small>${role === 'ventas' ? 'Pedidos del' : 'Devoluciones'}</small><b>${role === 'ventas' ? 'cliente' : 'y pedidos'}${unread ? ` <span class="count">${unread}</span>` : ''}</b></a>`
          : '';
      const cart = storeRole
        ? `<a class="hdr-cart" href="#/carrito" aria-label="Carrito, ${count} productos"><span class="hdr-cart-icon">${ui.icon('cart')}<span class="hdr-cart-count">${count}</span></span><b>Carrito</b></a>`
        : '';

      const navScreens = role ? VIL.data.roles[role].screens : [];
      const nav = storeRole
        ? `<a href="#/tienda" class="${route.name === 'tienda' && !q && !cat ? 'on' : ''}">${ui.icon('layers')}Todo</a>
           <a href="#/tienda?sort=vendidos" class="${route.query.sort === 'vendidos' ? 'on' : ''}">Más vendidos</a>
           ${data.categories.map((c) => `<a href="#/tienda?cat=${encodeURIComponent(c)}" class="${cat === c ? 'on' : ''}">${c}</a>`).join('')}
           ${navScreens.filter((s) => !STORE_SCREENS.has(s) || s === 'asistente').map((s) => `<a href="#/${s}" class="nav-role ${route.name === s ? 'on' : ''}">${ui.icon(screens[s].icon)}${screens[s].label}</a>`).join('')}`
        : navScreens.map((s) => `<a href="#/${s}" class="${route.name === s ? 'on' : ''}" ${route.name === s ? 'aria-current="page"' : ''}>${ui.icon(screens[s].icon)}${screens[s].label}</a>`).join('');

      return `<header class="hdr">
        <div class="hdr-main">
          <a class="hdr-logo" href="#/${this.home(role)}" aria-label="Vergara Logistics, inicio">
            <span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span></a>
          ${deliver}
          ${search}
          <div class="hdr-right">${account}${orders}${cart}</div>
        </div>
        <nav class="hdr-nav" aria-label="Menú">
          <div class="hdr-nav-links">${nav}</div>
          <span class="hdr-promo">${storeRole ? `${ui.icon('truck')}Pide antes de las ${VIL.data.params.cutoffHour - 12}:00 p. m. y recíbelo ${ui.deliveryText(services.catalog.deliveryDate())}` : `${ui.icon('shield')}Panel interno · ${ui.esc(data.roles[role].label)}`}</span>
          ${role ? '' : `<button class="hdr-theme" data-app="theme" aria-label="Cambiar a modo ${dark ? 'claro' : 'oscuro'}">${ui.icon(dark ? 'sun' : 'moon')}</button>`}
        </nav>
      </header>`;
    },

    footer() {
      const { ui, data } = VIL;
      return `<footer class="ftr">
        <button class="ftr-top" data-app="top">Volver arriba</button>
        <div class="ftr-cols">
          <div><h3>Conócenos</h3><p>${ui.esc(data.company.name)}</p><p>Distribución de consumo masivo en Lima Norte</p><p>Almacén: Puente Piedra, Lima</p></div>
          <div><h3>Entregas</h3><p>Reparto de ${data.params.deliveryHours}</p><p>Pedidos antes de las ${data.params.cutoffHour - 12}:00 p. m.: entrega al día siguiente</p><p>Confirmación con firma y foto</p></div>
          <div><h3>Tu cuenta</h3><p><a href="#/pedidos">Mis pedidos</a></p><p><a href="#/carrito">Carrito</a></p><p><a href="#/login">Cambiar de rol</a></p></div>
          <div><h3>Tecnología</h3><p>Inteligencia artificial en el navegador</p><p><a href="tests.html">Pruebas unitarias</a></p><p><a href="https://github.com/tonymontana1256/vergara-pro-peru" target="_blank" rel="noopener">Código en GitHub</a></p></div>
        </div>
        <div class="ftr-bottom"><span class="hdr-logo"><span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span></span>
          <span>© 2026 ${ui.esc(data.company.name)} · Vergara Intelligent Logistics · Prototipo académico</span></div>
      </footer>`;
    },

    render() {
      const root = document.getElementById('app');
      const focus = captureFocus();
      let route = parseHash();
      const role = this.session.role;

      if (route.name === 'login') {
        const ctx = { app: this, role, query: route.query };
        root.innerHTML = VIL.views.login.render(ctx);
        VIL.views.login.mount(root.firstElementChild, ctx);
        document.title = 'Iniciar sesión · Vergara';
        restoreFocus(focus);
        return;
      }

      // Control de acceso
      if (!this.allowed(role).includes(route.name)) {
        if (route.name && screens[route.name]) {
          if (!role) {
            this.returnTo = location.hash;
            VIL.ui.toast('Identifícate para continuar.', 'info');
            history.replaceState(null, '', '#/login');
            return this.render();
          }
          VIL.ui.toast('Su rol no tiene acceso a esa pantalla.', 'warn');
        }
        history.replaceState(null, '', `#/${this.home(role)}`);
        route = parseHash();
      }

      const ctx = { app: this, role, param: route.param, query: route.query };
      const view = screens[route.name].view();
      const storePage = STORE_SCREENS.has(route.name);
      root.innerHTML = `${this.header(route)}<main class="${storePage ? 'store-main' : 'view'}" id="view"></main>${this.footer()}`;
      const main = document.getElementById('view');
      try {
        main.innerHTML = view.render(ctx);
        if (view.mount) view.mount(main, ctx);
      } catch (err) {
        console.error(err);
        main.innerHTML = `<div class="alert alert-danger">${VIL.ui.icon('alertCircle')}<span class="grow">Ocurrió un error al mostrar la pantalla: ${VIL.ui.esc(err.message)}</span>
          <button class="btn" data-app="reset">Reiniciar datos</button></div>`;
      }
      this.bindShell(root);
      document.title = `${route.name === 'producto' && VIL.store.product(route.param) ? VIL.store.product(route.param).name : screens[route.name].label} · Vergara`;
      restoreFocus(focus);
    },

    bindShell(root) {
      root.querySelectorAll('.hdr, .ftr, #view').forEach((el) =>
        el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-app]');
          if (!t) return;
          const a = t.dataset.app;
          if (a === 'logout') this.logout();
          if (a === 'theme') this.toggleTheme();
          if (a === 'reset') VIL.store.reset();
          if (a === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
          if (a === 'account') {
            const menu = t.parentElement.querySelector('.hdr-menu');
            menu.hidden = !menu.hidden;
            t.setAttribute('aria-expanded', String(!menu.hidden));
          }
        })
      );
      const form = root.querySelector('[data-app="search"]');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const q = form.querySelector('#hdr-q').value.trim();
          const cat = form.querySelector('#hdr-cat').value;
          const params = new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { cat } : {}) });
          location.hash = params.toString() ? `#/tienda?${params}` : '#/tienda';
        });
        form.querySelector('#hdr-cat').addEventListener('change', () => form.requestSubmit());
      }
      const client = root.querySelector('[data-app="client"]');
      if (client) {
        client.addEventListener('change', () => {
          VIL.store.state.cartClient = client.value;
          VIL.store.commit();
          VIL.ui.toast(`Comprando para ${VIL.store.customer(client.value).name}.`, 'info');
        });
      }
    },
  };

  /* Conserva el foco y el cursor entre redibujados (búsquedas, cantidades, chat). */
  function captureFocus() {
    const el = document.activeElement;
    if (!el || !el.id) return null;
    let start = null;
    let end = null;
    try {
      start = el.selectionStart;
      end = el.selectionEnd;
    } catch (e) {
      /* inputs tipo number no exponen selección */
    }
    return { id: el.id, start, end };
  }

  function restoreFocus(f) {
    if (!f) return;
    const el = document.getElementById(f.id);
    if (!el) return;
    el.focus({ preventScroll: true });
    try {
      if (f.start != null) el.setSelectionRange(f.start, f.end);
    } catch (e) {
      /* sin selección */
    }
  }

  VIL.app = app;
  document.addEventListener('DOMContentLoaded', () => app.init());
})();
