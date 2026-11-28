/* Pantalla: iniciar sesión (acceso por roles). Cada rol ve solo las pantallas de su función. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const ROLE_ICONS = { cliente: 'user', ventas: 'tag', almacen: 'warehouse', repartidor: 'truck', gerencia: 'chart' };
  let picking = false;

  views.login = {
    render(ctx) {
      const { ui, data } = VIL;
      const current = ctx.role;
      const roles = Object.entries(data.roles)
        .map(
          ([key, r]) => `
          <button class="role-btn" data-role="${key}" ${key === 'cliente' ? `aria-expanded="${picking}" aria-controls="client-pick"` : ''}>
            <span class="role-icon">${ui.icon(ROLE_ICONS[key])}</span>
            <span><strong>${r.label}${current === key ? ' <span class="badge badge-ok">actual</span>' : ''}</strong><small>${r.desc}</small></span>
            <span class="arrow">${ui.icon('chevron')}</span>
          </button>
          ${
            key === 'cliente'
              ? `<div class="client-pick" id="client-pick" ${picking ? '' : 'hidden'}>
                  <label class="field">¿Qué bodega es usted?
                    <select class="select" id="login-client">
                      ${data.customers.map((c) => `<option value="${c.id}">${ui.esc(c.name)} · ${ui.esc(c.district)}</option>`).join('')}
                    </select>
                  </label>
                  <button class="btn-pill btn-pill-gold btn-block" data-action="enter-client">Continuar</button>
                </div>`
              : ''
          }`
        )
        .join('');

      return `<div class="signin">
        <a class="signin-logo" href="#/tienda" aria-label="Ir a la tienda Vergara">
          <span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span>
        </a>
        <main class="signin-card">
          <h1>Iniciar sesión</h1>
          <p class="muted">Elija su rol. Cada rol ve solo las pantallas de su función.</p>
          <div class="role-list">${roles}</div>
        </main>
        <div class="signin-divider"><span>¿Solo quiere mirar?</span></div>
        <a class="btn-pill btn-pill-light btn-block signin-guest" href="#/tienda">Explorar la tienda como invitado</a>
        <footer class="signin-foot">
          <p>${ui.esc(data.company.name)} · Puente Piedra, Lima · Prototipo académico</p>
          <p>Los datos se guardan en este navegador. <button class="linkish" data-action="reset">Reiniciar demostración</button></p>
        </footer>
      </div>`;
    },

    mount(root, ctx) {
      root.addEventListener('click', (e) => {
        const roleBtn = e.target.closest('[data-role]');
        if (roleBtn) {
          const role = roleBtn.dataset.role;
          if (role === 'cliente') {
            picking = !picking;
            ctx.app.render();
            if (picking) document.getElementById('login-client').focus();
            return;
          }
          picking = false;
          ctx.app.login(role);
          return;
        }
        const action = e.target.closest('[data-action]');
        if (!action) return;
        if (action.dataset.action === 'enter-client') {
          picking = false;
          ctx.app.login('cliente', document.getElementById('login-client').value);
        }
        if (action.dataset.action === 'reset') {
          VIL.store.reset();
          VIL.ui.toast('Se restauraron los datos de demostración.', 'ok');
        }
      });
    },
  };
})();
