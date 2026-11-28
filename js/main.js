/* Cabecera estilo tienda en línea, rutas, control de acceso por permisos, sesión y tema claro/oscuro. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const THEME_KEY = 'vergara-il:theme';

  // perms: basta con tener uno; 'public' = visible sin iniciar sesión; 'logged' = cualquier cuenta
  const screens = {
    tienda: { label: 'Tienda', icon: 'cart', view: () => VIL.views.store, perms: 'public' },
    producto: { label: 'Producto', icon: 'tag', view: () => VIL.views.product, perms: 'public' },
    carrito: { label: 'Carrito', icon: 'cart', view: () => VIL.views.cart, perms: 'public' },
    pedidos: { label: 'Mis pedidos', icon: 'box', view: () => VIL.views.orders, perms: ['pedidos.propios', 'pedidos.clientes'] },
    rastreo: { label: 'Rastrear pedido', icon: 'map', view: () => VIL.views.tracking, perms: ['pedidos.rastrear'], order: 'pedidos.rastrear' },
    factura: { label: 'Factura', icon: 'tag', view: () => VIL.views.invoice, perms: ['factura.ver'], order: 'factura.ver' },
    asistente: { label: 'Asistente', icon: 'chat', view: () => VIL.views.assistant, perms: ['asistente.usar'] },
    dashboard: { label: 'Dashboard', icon: 'chart', view: () => VIL.views.dashboard, perms: ['dashboard.ver'] },
    ia: { label: 'Inteligencia artificial', icon: 'sparkles', view: () => VIL.views.ai, perms: ['ia.ver'] },
    ventas: { label: 'Panel de ventas', icon: 'tag', view: () => VIL.views.sales, perms: ['ventas.ver'] },
    almacen: { label: 'Almacén', icon: 'warehouse', view: () => VIL.views.warehouse, perms: ['almacen.ver'] },
    distribucion: { label: 'Distribución', icon: 'truck', view: () => VIL.views.delivery, perms: ['reparto.ver'] },
    usuarios: { label: 'Usuarios y permisos', icon: 'users', view: () => VIL.views.users, perms: ['usuarios.gestionar'] },
    cuenta: { label: 'Mi cuenta', icon: 'user', view: () => VIL.views.account, perms: 'logged' },
  };
  const NAV = ['pedidos', 'asistente', 'dashboard', 'ia', 'ventas', 'almacen', 'distribucion', 'usuarios'];
  const STORE_SCREENS = new Set(['tienda', 'producto', 'carrito', 'pedidos', 'asistente', 'rastreo', 'cuenta']);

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
      this.auth = VIL.services.auth;
      this.auth.enforce = true;
      this.applyTheme(VIL.services.storage.get(THEME_KEY));
      VIL.ui.installTooltips();
      VIL.store.subscribe(() => this.render());
      window.addEventListener('hashchange', () => {
        this.render();
        window.scrollTo(0, 0);
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.hdr-account')) document.querySelectorAll('.hdr-menu').forEach((m) => (m.hidden = true));
      });
      // Actividad del usuario y cierre de sesión por inactividad
      let lastSave = 0;
      const activity = () => {
        if (!this.session.user) return;
        this.auth.touch();
        if (Date.now() - lastSave > 30000) {
          lastSave = Date.now();
          VIL.store.save();
        }
      };
      ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, activity, { passive: true }));
      setInterval(() => this.checkSession(), 15000);
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (!VIL.services.storage.get(THEME_KEY)) this.applyTheme(null);
        });
      }
      if (!this.checkSession()) this.render();
    },

    /** Si la sesión venció por inactividad, la cierra y lleva al inicio de sesión. */
    checkSession() {
      if (!this.auth.isExpired()) return false;
      this.auth.logout('expirada');
      this.returnTo = null;
      VIL.ui.toast('Su sesión se cerró por inactividad. Vuelva a ingresar.', 'warn');
      location.hash = '#/login?motivo=inactividad';
      this.render();
      return true;
    },

    get session() {
      return VIL.store.state.session;
    },

    allowed(name) {
      const sc = screens[name];
      if (!sc) return false;
      const acc = this.auth.current();
      if (!acc) return sc.perms === 'public';
      if (acc.mustChange) return name === 'cuenta';
      if (sc.perms === 'logged') return true;
      if (sc.perms === 'public') return this.auth.can('tienda.ver');
      return this.auth.canAny(sc.perms);
    },

    home() {
      const acc = this.auth.current();
      if (!acc) return 'tienda';
      if (acc.mustChange) return 'cuenta';
      const pref = this.auth.profile(acc).home;
      return this.allowed(pref) ? pref : ['tienda', ...NAV, 'cuenta'].find((s) => this.allowed(s));
    },

    go(path) {
      location.hash = `#/${path}`;
    },

    /** Llamado por la pantalla de inicio de sesión después de validar la contraseña. */
    afterLogin(result) {
      const acc = result.account;
      let target = `#/${this.home()}`;
      if (!result.mustChange && this.returnTo && this.allowed(this.returnTo.replace(/^#\/?/, '').split(/[/?]/)[0])) target = this.returnTo;
      this.returnTo = null;
      VIL.ui.toast(result.mustChange ? 'Por seguridad, cree su propia contraseña antes de continuar.' : `Bienvenido(a), ${acc.name}.`, result.mustChange ? 'warn' : 'ok');
      if (location.hash === target) this.render();
      else location.hash = target;
    },

    logout() {
      this.auth.logout();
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
      const auth = this.auth;
      const acc = auth.current();
      const storeOk = this.allowed('tienda');
      const buyer = auth.can('tienda.comprar');
      const cid = VIL.views.kit.customerId({ role: this.session.role });
      const customer = cid && store.customer(cid);
      const unread = this.session.role === 'cliente' && cid ? services.notifications.unread(cid) : 0;
      const count = services.cart.count();
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      const profile = acc && auth.profile(acc);

      let deliver = '';
      if (this.session.role === 'cliente') {
        deliver = `<div class="hdr-deliver">${ui.icon('pin')}<span><small>Entregar en</small><b>${ui.esc(customer.name)}</b></span></div>`;
      } else if (buyer) {
        deliver = `<label class="hdr-deliver">${ui.icon('pin')}<span><small>Comprando para</small>
          <select id="hdr-client" data-app="client">${data.customers.map((c) => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${ui.esc(c.name)}</option>`).join('')}</select></span></label>`;
      } else if (!acc) {
        deliver = `<a class="hdr-deliver" href="#/login">${ui.icon('pin')}<span><small>Hola</small><b>Elige tu bodega</b></span></a>`;
      }

      const q = route.name === 'tienda' ? route.query.q || '' : '';
      const cat = route.name === 'tienda' ? route.query.cat || '' : '';
      const search = storeOk
        ? `<form class="hdr-search" role="search" data-app="search">
            <label class="sr-only" for="hdr-cat">Categoría</label>
            <select id="hdr-cat"><option value="">Todas</option>${data.categories.map((c) => `<option ${c === cat ? 'selected' : ''}>${c}</option>`).join('')}</select>
            <label class="sr-only" for="hdr-q">Buscar en Vergara</label>
            <input id="hdr-q" type="search" placeholder="Buscar en Vergara: arroz, aceite, leche…" value="${ui.esc(q)}" autocomplete="off">
            <button type="submit" aria-label="Buscar">${ui.icon('search')}</button>
          </form>`
        : '<div class="hdr-spacer"></div>';

      const menuScreens = ['tienda', ...NAV].filter((s) => this.allowed(s));
      const account = acc
        ? `<div class="hdr-account">
            <button class="hdr-link" data-app="account" aria-haspopup="true" aria-expanded="false">
              <small>Hola, ${ui.esc(acc.name)}</small><b>Cuenta ${ui.icon('chevron', 'rot90')}</b></button>
            <div class="hdr-menu" hidden role="menu">
              <div class="menu-who"><span class="avatar">${ui.esc(initials(acc.name))}</span><div><b>${ui.esc(acc.name)}</b><small>${ui.esc(acc.user)}</small><span class="badge badge-brand">${ui.icon('shield')}${ui.esc(profile.label)}</span></div></div>
              <a role="menuitem" href="#/cuenta">${ui.icon('user')}Mi cuenta y permisos</a>
              ${menuScreens.map((s) => `<a role="menuitem" href="#/${s}">${ui.icon(screens[s].icon)}${screens[s].label}</a>`).join('')}
              <hr>
              <button role="menuitem" data-app="theme">${ui.icon(dark ? 'sun' : 'moon')}Modo ${dark ? 'claro' : 'oscuro'}</button>
              <button role="menuitem" data-app="logout">${ui.icon('logout')}Cerrar sesión</button>
            </div>
          </div>`
        : `<a class="hdr-link" href="#/login"><small>Hola, identifícate</small><b>Iniciar sesión</b></a>`;

      const orders = this.allowed('pedidos')
        ? `<a class="hdr-link hide-md" href="#/pedidos"><small>${this.session.role === 'cliente' ? 'Devoluciones' : 'Pedidos del'}</small><b>${this.session.role === 'cliente' ? 'y pedidos' : 'cliente'}${unread ? ` <span class="count">${unread}</span>` : ''}</b></a>`
        : '';
      const cart = storeOk
        ? `<a class="hdr-cart" href="#/carrito" aria-label="Carrito, ${count} productos"><span class="hdr-cart-icon">${ui.icon('cart')}<span class="hdr-cart-count">${count}</span></span><b>Carrito</b></a>`
        : '';

      const panels = NAV.filter((s) => this.allowed(s) && !(storeOk && ['pedidos'].includes(s)));
      const staff = Boolean(acc && profile.staff);
      const panelLinks = panels.map((s) => `<a href="#/${s}" class="nav-role ${route.name === s ? 'on' : ''}" ${route.name === s ? 'aria-current="page"' : ''}>${ui.icon(screens[s].icon)}${screens[s].label}</a>`).join('');
      // Personal: primero sus paneles y un acceso a la tienda. Clientes e invitados: categorías de la tienda.
      const nav = staff
        ? `${panelLinks}${storeOk ? `<a href="#/tienda" class="nav-role ${['tienda', 'producto', 'carrito'].includes(route.name) ? 'on' : ''}">${ui.icon('cart')}Tienda</a>` : ''}`
        : `${
            storeOk
              ? `<a href="#/tienda" class="${route.name === 'tienda' && !q && !cat ? 'on' : ''}">${ui.icon('layers')}Todo</a>
             <a href="#/tienda?sort=vendidos" class="${route.query.sort === 'vendidos' ? 'on' : ''}">Más vendidos</a>
             ${data.categories.map((c) => `<a href="#/tienda?cat=${encodeURIComponent(c)}" class="${cat === c ? 'on' : ''}">${c}</a>`).join('')}`
              : ''
          }${panelLinks}`;

      return `<header class="hdr">
        <div class="hdr-main">
          <a class="hdr-logo" href="#/${this.home()}" aria-label="Vergara Logistics, inicio">
            <span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span></a>
          ${deliver}
          ${search}
          <div class="hdr-right">${account}${orders}${cart}</div>
        </div>
        <nav class="hdr-nav" aria-label="Menú">
          <div class="hdr-nav-links">${nav}</div>
          <span class="hdr-promo">${
            storeOk && !staff
              ? `${ui.icon('truck')}Pide antes de las ${VIL.data.params.cutoffHour - 12}:00 p. m. y recíbelo ${ui.deliveryText(services.catalog.deliveryDate())}`
              : `${ui.icon('shield')}Panel interno · ${ui.esc(profile ? profile.label : '')}`
          }</span>
          ${acc ? '' : `<button class="hdr-theme" data-app="theme" aria-label="Cambiar a modo ${dark ? 'claro' : 'oscuro'}">${ui.icon(dark ? 'sun' : 'moon')}</button>`}
        </nav>
      </header>`;
    },

    footer() {
      const { ui, data } = VIL;
      return `<footer class="ftr">
        <button class="ftr-top" data-app="top">Volver arriba</button>
        <div class="ftr-cols">
          <div><h3>Conócenos</h3><p>${ui.esc(data.company.name)}</p><p>Distribución de consumo masivo en Lima Norte</p><p>Almacén: Puente Piedra, Lima</p></div>
          <div><h3>Entregas</h3><p>Reparto de ${data.params.deliveryHours}</p><p>Pedidos antes de las ${data.params.cutoffHour - 12}:00 p. m.: entrega al día siguiente</p><p>Rastreo en Google Maps y confirmación con firma y foto</p></div>
          <div><h3>Tu cuenta</h3><p><a href="#/cuenta">Mi cuenta</a></p><p><a href="#/pedidos">Mis pedidos</a></p><p><a href="#/carrito">Carrito</a></p></div>
          <div><h3>Seguridad y tecnología</h3><p>Contraseñas cifradas con SHA-256 y permisos por cuenta</p><p><a href="tests.html">Pruebas unitarias</a></p><p><a href="https://github.com/tonymontana1256/vergara-pro-peru" target="_blank" rel="noopener">Código en GitHub</a></p></div>
        </div>
        <div class="ftr-bottom"><span class="hdr-logo"><span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span></span>
          <span>© 2026 ${ui.esc(data.company.name)} · Vergara Intelligent Logistics · Prototipo académico</span></div>
      </footer>`;
    },

    render() {
      const root = document.getElementById('app');
      const focus = captureFocus();
      let route = parseHash();
      const auth = this.auth;

      if (route.name === 'login') {
        const ctx = { app: this, role: this.session.role, query: route.query };
        root.innerHTML = VIL.views.login.render(ctx);
        VIL.views.login.mount(root.firstElementChild, ctx);
        document.title = 'Iniciar sesión · Vergara';
        restoreFocus(focus);
        return;
      }

      // Control de acceso por permisos (pantalla y, si aplica, pedido concreto)
      let ok = this.allowed(route.name);
      if (ok && screens[route.name].order) ok = auth.canSeeOrder(VIL.store.order(route.param), screens[route.name].order);
      if (!ok) {
        if (route.name && screens[route.name]) {
          if (!auth.current()) {
            this.returnTo = location.hash;
            VIL.ui.toast('Inicie sesión para continuar.', 'info');
            history.replaceState(null, '', '#/login');
            return this.render();
          }
          if (!(auth.current().mustChange && route.name !== 'cuenta')) {
            auth.log('acceso.denegado', `Pantalla: ${screens[route.name].label}${route.param ? ` #${route.param}` : ''}`);
            VIL.store.save();
            VIL.ui.toast('Su cuenta no tiene permiso para ver esa pantalla.', 'warn');
          }
        }
        history.replaceState(null, '', `#/${this.home()}`);
        route = parseHash();
      }

      const ctx = { app: this, role: this.session.role, param: route.param, query: route.query, can: (p) => auth.can(p) };
      const view = screens[route.name].view();
      const storePage = STORE_SCREENS.has(route.name);
      root.innerHTML = `${this.header(route)}<main class="${storePage ? 'store-main' : 'view'} page-enter" id="view"></main>${this.footer()}`;
      const main = document.getElementById('view');
      try {
        main.innerHTML = view.render(ctx);
        if (view.mount) view.mount(main, ctx);
      } catch (err) {
        console.error(err);
        main.innerHTML = `<div class="alert alert-danger">${VIL.ui.icon('alertCircle')}<span class="grow">${VIL.ui.esc(err.message)}</span>
          <button class="btn" data-app="reset">Reiniciar datos</button></div>`;
      }
      this.bindShell(root);
      const prod = route.name === 'producto' && VIL.store.product(route.param);
      document.title = `${prod ? prod.name : screens[route.name].label} · Vergara`;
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

  function initials(name) {
    return String(name || '?')
      .split(/\s+/)
      .filter((w) => /^[A-ZÁÉÍÓÚÑa-záéíóúñ]/.test(w))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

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
  VIL.ui.initials = initials;
  document.addEventListener('DOMContentLoaded', () => app.init());
})();
