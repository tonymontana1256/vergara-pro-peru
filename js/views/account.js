/* Pantalla: Mi cuenta (datos, permisos de la cuenta, cambio de contraseña y actividad reciente). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  const EVENT_LABELS = {
    'login.ok': 'Ingreso',
    'login.fallido': 'Intento fallido',
    'login.bloqueado': 'Bloqueo por intentos',
    logout: 'Cierre de sesión',
    'sesion.expirada': 'Sesión expirada',
    'acceso.denegado': 'Acceso denegado',
    'password.cambiada': 'Cambio de contraseña',
    'password.restablecida': 'Contraseña restablecida',
    'cuenta.creada': 'Cuenta creada',
    'cuenta.activada': 'Cuenta activada',
    'cuenta.desactivada': 'Cuenta desactivada',
    'cuenta.desbloqueada': 'Cuenta desbloqueada',
    'permisos.cambiados': 'Permisos modificados',
    'permisos.restablecidos': 'Permisos restablecidos',
    'excel.descargado': 'Excel descargado',
    'factura.vista': 'Factura consultada',
  };
  views.EVENT_LABELS = EVENT_LABELS;

  function checks(p) {
    return [
      [String(p).length >= 8, '8 caracteres o más'],
      [/[A-ZÑ]/.test(p), 'Una mayúscula'],
      [/[a-zñ]/.test(p), 'Una minúscula'],
      [/\d/.test(p), 'Un número'],
    ];
  }

  views.account = {
    render() {
      const { ui, services, store } = VIL;
      const auth = services.auth;
      const acc = auth.current();
      const profile = auth.profile(acc);
      const perms = auth.permsOf(acc);
      const session = store.state.session;
      const mine = auth.audit(300).filter((e) => e.user === acc.user).slice(0, 8);
      const isClient = !profile.staff;

      const groups = auth.PERMISSIONS.map((g) => {
        const items = g.items.filter((i) => (isClient ? true : !auth.CLIENT_ONLY.has(i[0])));
        if (!items.length) return '';
        return `<div class="perm-group"><h3>${g.group}</h3><ul>${items
          .map(([k, label]) => `<li class="${perms.has(k) ? 'yes' : 'no'}">${ui.icon(perms.has(k) ? 'checkCircle' : 'lock')}<span>${label}</span></li>`)
          .join('')}</ul></div>`;
      }).join('');

      const pwForm = `<section class="card" aria-labelledby="pw-h">
        <div class="card-head"><h2 id="pw-h">${ui.icon('key')}${acc.mustChange ? 'Cree su contraseña' : 'Cambiar contraseña'}</h2></div>
        <form class="stack" data-pw autocomplete="off" style="gap:12px">
          <input type="text" name="username" autocomplete="username" value="${ui.esc(acc.user)}" hidden>
          <label class="field">${acc.mustChange ? 'Contraseña temporal' : 'Contraseña actual'}<input class="input" id="pw-current" type="password" autocomplete="current-password" required></label>
          <label class="field">Nueva contraseña<input class="input" id="pw-new" type="password" autocomplete="new-password" required></label>
          <ul class="pw-checks" id="pw-checks">${checks('').map(([ok, l]) => `<li class="${ok ? 'yes' : 'no'}">${ui.icon(ok ? 'checkCircle' : 'x')}${l}</li>`).join('')}</ul>
          <label class="field">Repita la nueva contraseña<input class="input" id="pw-repeat" type="password" autocomplete="new-password" required></label>
          <button class="btn-pill btn-pill-lg" type="submit">${ui.icon('check')}Guardar contraseña</button>
        </form>
      </section>`;

      return `<div class="store-page">
        <div class="page-head"><div><h1>Mi cuenta</h1><p>Datos de acceso, permisos y seguridad.</p></div></div>
        ${
          acc.mustChange
            ? `<div class="alert alert-danger" role="alert">${ui.icon('key')}<span class="grow">Su cuenta usa una contraseña temporal. Cree su propia contraseña para acceder al sistema.</span></div>`
            : ''
        }
        <div class="grid grid-main-aside">
          <div class="stack">
            <section class="card profile-card">
              <span class="avatar avatar-lg">${ui.esc(ui.initials(acc.name))}</span>
              <div>
                <h2>${ui.esc(acc.name)}</h2>
                <p class="muted">${ui.esc(acc.user)}</p>
                <div class="chips" style="margin-top:8px">${ui.badge('brand', profile.label, 'shield')}${acc.perms ? ui.badge('warn', 'Permisos personalizados por Gerencia', 'key') : ''}</div>
              </div>
              <dl class="kv">
                <dt>Sesión iniciada</dt><dd>${session.loginAt ? ui.dateTime(session.loginAt) : '—'}</dd>
                <dt>Cierre automático</dt><dd>tras ${Math.round(auth.IDLE_MS / 60000)} min sin actividad</dd>
                ${acc.customerId ? `<dt>Bodega</dt><dd>${ui.esc(store.customer(acc.customerId).name)} · ${ui.esc(store.customer(acc.customerId).district)}</dd>` : ''}
              </dl>
            </section>
            ${
              acc.mustChange
                ? ''
                : `<section class="card"><div class="card-head"><h2>${ui.icon('shield')}Lo que su cuenta puede ver y hacer</h2>
                    <span class="subtle">${perms.size} permiso(s)</span></div><div class="perm-grid">${groups}</div></section>`
            }
          </div>
          <aside class="stack">
            ${pwForm}
            <section class="card"><div class="card-head"><h2>${ui.icon('clock')}Actividad reciente</h2></div>
              ${
                mine.length
                  ? `<ul class="list">${mine.map((e) => `<li><div class="list-row"><b>${EVENT_LABELS[e.event] || e.event}</b><span class="subtle">${ui.ago(e.at)}</span></div><div class="subtle">${ui.esc(e.detail || '')}</div></li>`).join('')}</ul>`
                  : '<p class="empty">Sin actividad.</p>'
              }
            </section>
          </aside>
        </div>
      </div>`;
    },

    mount(root, ctx) {
      const { ui, services } = VIL;
      const pwNew = root.querySelector('#pw-new');
      pwNew.addEventListener('input', () => {
        root.querySelector('#pw-checks').innerHTML = checks(pwNew.value)
          .map(([ok, l]) => `<li class="${ok ? 'yes' : 'no'}">${ui.icon(ok ? 'checkCircle' : 'x')}${l}</li>`)
          .join('');
      });
      root.querySelector('[data-pw]').addEventListener('submit', (e) => {
        e.preventDefault();
        const cur = root.querySelector('#pw-current').value;
        const next = pwNew.value;
        if (next !== root.querySelector('#pw-repeat').value) return ui.toast('Las contraseñas nuevas no coinciden.', 'danger');
        try {
          const wasTemp = services.auth.current().mustChange;
          services.auth.changePassword(cur, next);
          ui.toast('Contraseña actualizada.', 'ok');
          if (wasTemp) ctx.app.go(ctx.app.home());
          else ctx.app.render();
        } catch (err) {
          ui.toast(err.message, 'danger');
        }
      });
    },
  };
})();
