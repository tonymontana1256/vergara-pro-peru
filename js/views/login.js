/* Pantalla: iniciar sesión con correo y contraseña.
 * Seguridad: contraseñas con hash, mensaje genérico ante error, bloqueo tras 5 intentos y bitácora.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { user: '', error: '', remaining: null, lockedUntil: 0, show: false };
  let timer = null;

  // Contraseñas de las cuentas de demostración (solo para la presentación del prototipo;
  // en los datos de la aplicación se guardan únicamente la sal y el hash).
  const DEMO = [
    ['gerencia@vergara.pe', 'Gerencia#2026'],
    ['jefe.ventas@vergara.pe', 'JefeVentas#2026'],
    ['ventas@vergara.pe', 'Ventas#2026'],
    ['ventas2@vergara.pe', 'Ventas#2026'],
    ['almacen@vergara.pe', 'Almacen#2026'],
    ['reparto@vergara.pe', 'Reparto#2026'],
  ];
  const CLIENT_PASS = 'Bodega#2026';

  function countdown(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  views.login = {
    render(ctx) {
      const { ui, services, data } = VIL;
      const auth = services.auth;
      const locked = local.lockedUntil > Date.now();
      const staff = DEMO.map(([user, pass]) => ({ acc: auth.account(user), pass })).filter((r) => r.acc);
      const clients = auth.accounts().filter((a) => a.profile === 'cliente');
      const expired = ctx.query && ctx.query.motivo === 'inactividad';

      return `<div class="signin">
        <a class="signin-logo" href="#/tienda" aria-label="Ir a la tienda Vergara">
          <span class="brand-mark">${ui.icon('truck')}</span><span class="logo-word">vergara<small>logistics</small></span>
        </a>
        <main class="signin-card">
          <h1>Iniciar sesión</h1>
          ${expired ? `<div class="alert alert-info">${ui.icon('clock')}<span class="grow">Su sesión se cerró por inactividad (15 min).</span></div>` : ''}
          ${
            local.error
              ? `<div class="alert ${locked ? 'alert-danger' : 'alert-danger'}" role="alert">${ui.icon('alertCircle')}<span class="grow">${ui.esc(local.error)}${
                  locked ? ` La cuenta <b>${ui.esc(local.lockedUser)}</b> podrá intentar de nuevo en <b id="lock-left">${countdown(local.lockedUntil - Date.now())}</b>.` : local.remaining != null && local.remaining <= 3 ? ` Le quedan ${local.remaining} intento(s).` : ''
                }</span></div>`
              : ''
          }
          <form class="signin-form" data-login autocomplete="on" novalidate>
            <label class="field">Correo
              <input class="input" id="login-user" name="username" type="email" autocomplete="username" inputmode="email" placeholder="usuario@vergara.pe" value="${ui.esc(local.user)}" required>
            </label>
            <label class="field">Contraseña
              <span class="pass-wrap">
                <input class="input" id="login-pass" name="password" type="${local.show ? 'text' : 'password'}" autocomplete="current-password" placeholder="••••••••" required>
                <button type="button" class="pass-toggle" data-action="toggle-pass" aria-label="${local.show ? 'Ocultar' : 'Mostrar'} contraseña">${ui.icon(local.show ? 'eyeOff' : 'eye')}</button>
              </span>
            </label>
            <button class="btn-pill btn-pill-lg btn-pill-gold" type="submit">${ui.icon('shield')}Ingresar</button>
            <p class="subtle signin-note">${ui.icon('shield')} Contraseñas cifradas (SHA-256 + sal) · bloqueo tras ${auth.MAX_ATTEMPTS} intentos · cierre automático tras 15 min sin actividad.</p>
          </form>
        </main>

        <details class="demo-accounts">
          <summary>${ui.icon('users')}Cuentas registradas para la demostración</summary>
          <p class="subtle">Toque una cuenta para completar el formulario. Cada cuenta ve solo lo que sus permisos le permiten.</p>
          <ul>${staff
            .map(
              ({ acc, pass }) => `<li><button type="button" class="demo-acc" data-fill="${ui.esc(acc.user)}" data-pass="${ui.esc(pass)}">
                <span class="avatar">${ui.esc(VIL.ui.initials ? VIL.ui.initials(acc.name) : acc.name[0])}</span>
                <span><b>${ui.esc(acc.name)}</b> · ${ui.esc(auth.profile(acc).label)}${acc.perms ? ' <em>(permisos personalizados)</em>' : ''}<small>${ui.esc(acc.user)} · <code>${ui.esc(pass)}</code></small></span>
              </button></li>`
            )
            .join('')}</ul>
          <label class="field">Clientes (${clients.length} bodegas) · contraseña <code>${CLIENT_PASS}</code>
            <select class="select" id="demo-client">${clients.map((c) => `<option value="${ui.esc(c.user)}">${ui.esc(c.name)} · ${ui.esc(c.user)}</option>`).join('')}</select>
          </label>
          <button type="button" class="btn-pill btn-pill-light btn-pill-sm" data-action="fill-client">Usar esta bodega</button>
        </details>

        <div class="signin-divider"><span>¿Solo quiere mirar?</span></div>
        <a class="btn-pill btn-pill-light btn-block signin-guest" href="#/tienda">Explorar la tienda como invitado</a>
        <footer class="signin-foot">
          <p>${ui.esc(data.company.name)} · Puente Piedra, Lima · Prototipo académico</p>
          <p>Los datos se guardan en este navegador. <button class="linkish" data-action="reset">Reiniciar demostración</button></p>
        </footer>
      </div>`;
    },

    mount(root, ctx) {
      const auth = VIL.services.auth;
      clearInterval(timer);
      if (local.lockedUntil > Date.now()) {
        timer = setInterval(() => {
          const el = document.getElementById('lock-left');
          if (local.lockedUntil <= Date.now()) {
            clearInterval(timer);
            local.error = '';
            ctx.app.render();
          } else if (el) el.textContent = countdown(local.lockedUntil - Date.now());
        }, 1000);
      }
      const fill = (user, pass) => {
        local.user = user;
        root.querySelector('#login-user').value = user;
        root.querySelector('#login-pass').value = pass;
        root.querySelector('#login-pass').focus();
      };
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action], [data-fill]');
        if (!el) return;
        if (el.dataset.fill) return fill(el.dataset.fill, el.dataset.pass);
        if (el.dataset.action === 'fill-client') return fill(root.querySelector('#demo-client').value, CLIENT_PASS);
        if (el.dataset.action === 'toggle-pass') {
          const input = root.querySelector('#login-pass');
          local.show = input.type === 'password';
          input.type = local.show ? 'text' : 'password';
          el.innerHTML = VIL.ui.icon(local.show ? 'eyeOff' : 'eye');
          el.setAttribute('aria-label', `${local.show ? 'Ocultar' : 'Mostrar'} contraseña`);
          return;
        }
        if (el.dataset.action === 'reset') {
          VIL.store.reset();
          VIL.ui.toast('Se restauraron los datos de demostración.', 'ok');
        }
      });
      root.querySelector('[data-login]').addEventListener('submit', (e) => {
        e.preventDefault();
        const user = root.querySelector('#login-user').value;
        const pass = root.querySelector('#login-pass').value;
        local.user = user.trim();
        if (!user.trim() || !pass) {
          local.error = 'Ingrese su correo y contraseña.';
          local.remaining = null;
          return ctx.app.render();
        }
        const res = auth.login(user, pass);
        if (!res.ok) {
          local.error = res.error;
          local.remaining = res.remaining ?? null;
          local.lockedUntil = res.lockedUntil || 0;
          local.lockedUser = local.user;
          ctx.app.render();
          const p = document.getElementById('login-pass');
          if (p && !res.locked) p.focus();
          return;
        }
        Object.assign(local, { error: '', remaining: null, lockedUntil: 0, show: false, user: '' });
        clearInterval(timer);
        ctx.app.afterLogin(res);
      });
    },
  };
})();
