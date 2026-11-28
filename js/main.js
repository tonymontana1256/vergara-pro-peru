/* Menú por rol, control de acceso, renderizado y tema claro/oscuro. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const THEME_KEY = 'vergara-il:theme';

  const screens = {
    portal: { label: 'Portal de Clientes', icon: 'cart', view: () => VIL.views.portal },
    asistente: { label: 'Asistente', icon: 'chat', view: () => VIL.views.assistant },
    ventas: { label: 'Ventas', icon: 'tag', view: () => VIL.views.sales },
    almacen: { label: 'Almacén', icon: 'warehouse', view: () => VIL.views.warehouse },
    distribucion: { label: 'Distribución', icon: 'truck', view: () => VIL.views.delivery },
    dashboard: { label: 'Dashboard', icon: 'chart', view: () => VIL.views.dashboard },
    ia: { label: 'Inteligencia artificial', icon: 'sparkles', view: () => VIL.views.ai },
  };

  const app = {
    screens,

    init() {
      VIL.store.init();
      this.applyTheme(VIL.services.storage.get(THEME_KEY));
      VIL.ui.installTooltips();
      VIL.store.subscribe(() => this.render());
      window.addEventListener('hashchange', () => this.render());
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

    login(role, clientId = null) {
      this.session.role = role;
      this.session.clientId = role === 'cliente' ? clientId : null;
      VIL.store.save();
      const first = VIL.data.roles[role].screens[0];
      if (location.hash === `#/${first}`) this.render();
      else location.hash = `#/${first}`;
      const who = role === 'cliente' ? VIL.store.customer(clientId).name : VIL.data.roles[role].label;
      VIL.ui.toast(`Sesión iniciada: ${who}.`, 'ok');
    },

    logout() {
      this.session.role = null;
      this.session.clientId = null;
      VIL.store.save();
      history.replaceState(null, '', location.pathname + location.search);
      this.render();
    },

    /** Control de acceso: si el rol no tiene la pantalla pedida, se redirige a la suya. */
    currentScreen() {
      const allowed = VIL.data.roles[this.session.role].screens;
      const wanted = location.hash.replace(/^#\/?/, '');
      if (allowed.includes(wanted)) return wanted;
      if (wanted && screens[wanted]) VIL.ui.toast('Su rol no tiene acceso a esa pantalla.', 'warn');
      history.replaceState(null, '', `#/${allowed[0]}`);
      return allowed[0];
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

    header(current) {
      const { ui, store, data } = VIL;
      const role = this.session.role;
      const who = role === 'cliente' ? store.customer(this.session.clientId).name : data.roles[role].label;
      const unread = role === 'cliente' ? VIL.services.notifications.unread(this.session.clientId) : 0;
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      const tabs = data.roles[role].screens
        .map((s) => {
          const badge = s === 'portal' && unread ? ` <span class="count" aria-label="${unread} notificaciones nuevas">${unread}</span>` : '';
          return `<a class="tab" href="#/${s}" ${s === current ? 'aria-current="page"' : ''}>${ui.icon(screens[s].icon)}${screens[s].label}${badge}</a>`;
        })
        .join('');
      return `<header class="topbar">
        <a class="brand" href="#/${data.roles[role].screens[0]}" aria-label="Vergara Logistics, inicio">
          <span class="brand-mark">${ui.icon('truck')}</span><span class="brand-name">VERGARA <span>LOGISTICS</span></span></a>
        <nav class="tabs" aria-label="Pantallas de ${data.roles[role].label}">${tabs}</nav>
        <div class="session">
          <span class="role-chip" title="${ui.esc(who)}">${ui.icon(role === 'cliente' ? 'user' : 'shield')}${ui.esc(who)}</span>
          <button class="btn btn-ghost btn-icon" data-app="theme" aria-label="Cambiar a modo ${dark ? 'claro' : 'oscuro'}">${ui.icon(dark ? 'sun' : 'moon')}</button>
          <button class="btn btn-sm" data-app="logout">${ui.icon('logout')}<span class="btn-label-hide">Cambiar rol</span></button>
        </div>
      </header>`;
    },

    render() {
      const root = document.getElementById('app');
      const focus = captureFocus();
      const ctx = { app: this, role: this.session.role };

      if (!this.session.role) {
        root.innerHTML = VIL.views.login.render(ctx);
        VIL.views.login.mount(root.firstElementChild, ctx);
        document.title = 'Ingresar · Vergara Intelligent Logistics';
        restoreFocus(focus);
        return;
      }

      const current = this.currentScreen();
      const view = screens[current].view();
      root.innerHTML = `${this.header(current)}<main class="view" id="view"></main>`;
      const main = document.getElementById('view');
      try {
        main.innerHTML = view.render(ctx) + `<p class="footer-note">Vergara Intelligent Logistics · Distribuidora Vergara S.A.C. · Prototipo funcional</p>`;
        if (view.mount) view.mount(main, ctx);
      } catch (err) {
        console.error(err);
        main.innerHTML = `<div class="alert alert-danger">${VIL.ui.icon('alertCircle')}<span class="grow">Ocurrió un error al mostrar la pantalla: ${VIL.ui.esc(err.message)}</span>
          <button class="btn" data-app="reset">Reiniciar datos</button></div>`;
      }
      root.querySelector('.topbar').addEventListener('click', (e) => {
        const el = e.target.closest('[data-app]');
        if (!el) return;
        if (el.dataset.app === 'logout') this.logout();
        if (el.dataset.app === 'theme') this.toggleTheme();
      });
      main.addEventListener('click', (e) => {
        if (e.target.closest('[data-app="reset"]')) VIL.store.reset();
      });
      document.title = `${screens[current].label} · Vergara Logistics`;
      restoreFocus(focus);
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
