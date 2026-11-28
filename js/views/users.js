/* Pantalla: Usuarios y permisos (Gerencia).
 * Gerencia crea cuentas de personal (vendedores, almaceneros, repartidores, jefes y gerentes),
 * asigna o quita permisos, bloquea/activa cuentas y revisa la bitácora. No gestiona cuentas de clientes.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { tab: 'personal', editing: null, creating: false, created: null };

  function staffTab() {
    const { ui, services } = VIL;
    const auth = services.auth;
    const me = VIL.store.state.session.user;
    const staff = auth.accounts().filter((a) => auth.profile(a).staff);
    return `<div class="table-wrap"><table class="users-table">
      <thead><tr><th>Persona</th><th>Perfil</th><th>Permisos</th><th>Estado</th><th class="hide-sm">Último acceso</th><th></th></tr></thead>
      <tbody>${staff
        .map((a) => {
          const st = auth.status(a);
          const n = auth.permsOf(a).size;
          return `<tr data-user="${ui.esc(a.user)}" class="${local.editing === a.user ? 'row-on' : ''}">
            <td><div class="who"><span class="avatar">${ui.esc(ui.initials(a.name))}</span><div><b>${ui.esc(a.name)}${a.user === me ? ' <span class="subtle">(usted)</span>' : ''}</b><div class="row-sub">${ui.esc(a.user)}</div></div></div></td>
            <td>${ui.esc(auth.profile(a).label)}</td>
            <td>${n} ${a.perms ? ui.badge('warn', 'Personalizados', 'key') : '<span class="subtle">del perfil</span>'}</td>
            <td>${ui.badge(st.tone, st.label)}</td>
            <td class="hide-sm"><span class="subtle">${a.lastLogin ? ui.ago(a.lastLogin) : 'Nunca'}</span></td>
            <td class="actions">
              <button class="btn btn-sm" data-u="edit">${ui.icon('key')}Permisos</button>
              ${st.key === 'bloqueada' ? `<button class="btn btn-sm" data-u="unlock">${ui.icon('lock')}Desbloquear</button>` : ''}
              ${a.user !== me ? `<button class="btn btn-ghost btn-sm" data-u="${a.active === false ? 'activate' : 'deactivate'}">${a.active === false ? 'Activar' : 'Desactivar'}</button>` : ''}
              ${a.user !== me ? `<button class="btn btn-ghost btn-sm" data-u="reset-pass">Restablecer contraseña</button>` : ''}
            </td>
          </tr>${local.editing === a.user ? `<tr class="editor-row"><td colspan="6">${editor(a)}</td></tr>` : ''}`;
        })
        .join('')}</tbody></table></div>`;
  }

  function editor(a) {
    const { ui, services } = VIL;
    const auth = services.auth;
    const perms = auth.permsOf(a);
    const base = new Set(auth.profile(a).perms);
    const me = VIL.store.state.session.user;
    return `<form class="perm-editor" data-editor="${ui.esc(a.user)}">
      <div class="list-row"><b>Permisos de ${ui.esc(a.name)}</b><span class="subtle">Perfil base: ${ui.esc(auth.profile(a).label)} · lo marcado con ● viene del perfil</span></div>
      <div class="perm-grid">${auth
        .assignablePerms()
        .map(
          (g) => `<fieldset class="perm-group"><legend>${g.group}</legend>${g.items
            .map(([k, label]) => {
              const locked = a.user === me && k === 'usuarios.gestionar';
              return `<label class="check"><input type="checkbox" name="perm" value="${k}" ${perms.has(k) ? 'checked' : ''} ${locked ? 'disabled' : ''}> ${label}${base.has(k) ? ' <span class="dot-base" title="Incluido en el perfil">●</span>' : ''}</label>`;
            })
            .join('')}</fieldset>`
        )
        .join('')}</div>
      <div class="editor-actions">
        <button class="btn-pill" type="submit">${ui.icon('check')}Guardar permisos</button>
        <button class="btn-pill btn-pill-light" type="button" data-u="reset-perms">Volver a los del perfil</button>
        <button class="linkish" type="button" data-u="close">Cerrar</button>
      </div>
    </form>`;
  }

  function clientsTab() {
    const { ui, services } = VIL;
    const auth = services.auth;
    const clients = auth.accounts().filter((a) => !auth.profile(a).staff);
    return `<div class="alert alert-info">${ui.icon('info')}<span class="grow">Las cuentas de clientes (bodegas) no se crean ni se modifican desde Gerencia. Aquí solo se consultan.</span></div>
      <div class="table-wrap"><table><thead><tr><th>Bodega</th><th>Usuario</th><th>Estado</th><th class="hide-sm">Último acceso</th></tr></thead>
      <tbody>${clients
        .map((a) => {
          const st = auth.status(a);
          return `<tr><td class="row-title">${ui.esc(a.name)}</td><td><span class="subtle">${ui.esc(a.user)}</span></td><td>${ui.badge(st.tone, st.label)}</td><td class="hide-sm"><span class="subtle">${a.lastLogin ? ui.ago(a.lastLogin) : 'Nunca'}</span></td></tr>`;
        })
        .join('')}</tbody></table></div>`;
  }

  function matrixTab() {
    const { ui, services, data } = VIL;
    const auth = services.auth;
    const profs = Object.entries(data.profiles);
    return `<div class="table-wrap"><table class="matrix">
      <thead><tr><th>Permiso</th>${profs.map(([, p]) => `<th class="c">${ui.esc(p.label)}</th>`).join('')}</tr></thead>
      <tbody>${auth.PERMISSIONS.map(
        (g) =>
          `<tr class="grp"><td colspan="${profs.length + 1}">${g.group}</td></tr>` +
          g.items
            .map(([k, label]) => `<tr><td>${label}</td>${profs.map(([, p]) => `<td class="c">${p.perms.includes(k) ? `<span class="yes" aria-label="sí">${ui.icon('checkCircle')}</span>` : '<span class="no" aria-label="no">—</span>'}</td>`).join('')}</tr>`)
            .join('')
      ).join('')}</tbody></table></div>`;
  }

  function auditTab() {
    const { ui, services } = VIL;
    const labels = views.EVENT_LABELS || {};
    const rows = services.auth.audit(80);
    const tone = (ev) => (/fallido|bloqueado|denegado|desactivada/.test(ev) ? 'danger' : /expirada|restablec|temporal/.test(ev) ? 'warn' : 'ok');
    return rows.length
      ? `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Evento</th><th>Detalle</th></tr></thead>
        <tbody>${rows
          .map((e) => `<tr><td><span class="subtle">${ui.dateTime(e.at)}</span></td><td>${ui.esc(e.user)}</td><td>${ui.badge(tone(e.event), labels[e.event] || e.event)}</td><td><span class="subtle">${ui.esc(e.detail || '')}</span></td></tr>`)
          .join('')}</tbody></table></div>`
      : '<p class="empty">Sin eventos registrados.</p>';
  }

  views.users = {
    render() {
      const { ui, services } = VIL;
      const auth = services.auth;
      const staffCount = auth.accounts().filter((a) => auth.profile(a).staff).length;
      const tabs = [
        ['personal', `Personal (${staffCount})`, 'users'],
        ['clientes', 'Clientes', 'user'],
        ['matriz', 'Matriz de permisos', 'layers'],
        ['bitacora', 'Bitácora de accesos', 'clock'],
      ]
        .map(([k, l, icon]) => `<button role="tab" aria-selected="${local.tab === k}" data-tab="${k}">${ui.icon(icon)}${l}</button>`)
        .join('');
      const body = local.tab === 'clientes' ? clientsTab() : local.tab === 'matriz' ? matrixTab() : local.tab === 'bitacora' ? auditTab() : staffTab();

      return `
      <div class="page-head">
        <div><h1>Usuarios y permisos</h1><p>Cree cuentas para su equipo y decida qué puede ver y hacer cada persona.</p></div>
        <button class="btn-pill btn-pill-gold" data-u="new">${ui.icon('userPlus')}Nueva cuenta de personal</button>
      </div>
      ${
        local.created
          ? `<div class="alert alert-ok temp-pass" role="status">${ui.icon('key')}<span class="grow">Cuenta creada para <b>${ui.esc(local.created.name)}</b> (${ui.esc(local.created.user)}). Contraseña temporal:
              <code id="temp-pass">${ui.esc(local.created.pass)}</code> — entréguela en persona; el sistema pedirá cambiarla en el primer ingreso.</span>
              <button class="btn btn-sm" data-u="copy">${ui.icon('copy')}Copiar</button><button class="btn btn-ghost btn-sm" data-u="dismiss">Cerrar</button></div>`
          : ''
      }
      ${
        local.creating
          ? `<section class="card" style="margin-bottom:16px"><div class="card-head"><h2>${ui.icon('userPlus')}Nueva cuenta de personal</h2></div>
              <form class="form-row" data-create autocomplete="off">
                <label class="field" style="flex:2">Nombre y apellido<input class="input" id="nu-name" required placeholder="Ej.: Rosa Paredes"></label>
                <label class="field" style="flex:2">Correo (usuario)<input class="input" id="nu-user" type="email" required placeholder="rosa.paredes@vergara.pe"></label>
                <label class="field" style="flex:2">Perfil
                  <select class="select" id="nu-profile">${auth
                    .staffProfiles()
                    .map(([k, p]) => `<option value="${k}" ${k === 'vendedor' ? 'selected' : ''}>${ui.esc(p.label)} — ${ui.esc(p.desc)}</option>`)
                    .join('')}</select></label>
                <button class="btn-pill" type="submit">${ui.icon('check')}Crear cuenta</button>
                <button class="linkish" type="button" data-u="cancel">Cancelar</button>
              </form>
              <p class="subtle" style="margin-top:8px">${ui.icon('info')} Los clientes no se crean aquí. La contraseña temporal se genera al azar y solo se muestra una vez.</p>
            </section>`
          : ''
      }
      <section class="card">
        <div class="tabs-inline" role="tablist">${tabs}</div>
        ${body}
      </section>`;
    },

    mount(root, ctx) {
      const { ui, services } = VIL;
      const auth = services.auth;
      const act = (fn) => {
        try {
          fn();
        } catch (err) {
          ui.toast(err.message, 'danger');
        }
      };
      root.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-tab]');
        if (tab) {
          local.tab = tab.dataset.tab;
          return ctx.app.render();
        }
        const el = e.target.closest('[data-u]');
        if (!el) return;
        const row = el.closest('[data-user]') || el.closest('[data-editor]');
        const user = row ? row.dataset.user || row.dataset.editor : null;
        switch (el.dataset.u) {
          case 'new':
            local.creating = true;
            local.created = null;
            ctx.app.render();
            return document.getElementById('nu-name').focus();
          case 'cancel':
            local.creating = false;
            return ctx.app.render();
          case 'dismiss':
            local.created = null;
            return ctx.app.render();
          case 'copy':
            if (navigator.clipboard) navigator.clipboard.writeText(local.created.pass).then(() => ui.toast('Contraseña copiada.', 'ok'));
            return;
          case 'edit':
            local.editing = local.editing === user ? null : user;
            return ctx.app.render();
          case 'close':
            local.editing = null;
            return ctx.app.render();
          case 'unlock':
            return act(() => {
              auth.unlock(user);
              ui.toast('Cuenta desbloqueada.', 'ok');
            });
          case 'activate':
          case 'deactivate':
            return act(() => {
              auth.setActive(user, el.dataset.u === 'activate');
              ui.toast(el.dataset.u === 'activate' ? 'Cuenta activada.' : 'Cuenta desactivada: ya no podrá ingresar.', 'ok');
            });
          case 'reset-pass':
            return act(() => {
              const temp = auth.resetPassword(user);
              local.created = { name: auth.account(user).name, user, pass: temp };
              ctx.app.render();
              ui.toast('Se generó una contraseña temporal.', 'ok');
            });
          case 'reset-perms':
            return act(() => {
              auth.resetPerms(user);
              ui.toast('Permisos restablecidos al perfil.', 'ok');
            });
          default:
        }
      });
      root.addEventListener('submit', (e) => {
        e.preventDefault();
        if (e.target.matches('[data-create]')) {
          act(() => {
            const res = auth.createAccount({
              name: root.querySelector('#nu-name').value,
              user: root.querySelector('#nu-user').value,
              profile: root.querySelector('#nu-profile').value,
            });
            local.creating = false;
            local.created = { name: res.account.name, user: res.account.user, pass: res.temporaryPassword };
            local.tab = 'personal';
            ctx.app.render();
            ui.toast('Cuenta creada.', 'ok');
          });
        }
        if (e.target.matches('[data-editor]')) {
          const user = e.target.dataset.editor;
          const perms = [...e.target.querySelectorAll('input[name="perm"]')].filter((i) => i.checked || i.disabled).map((i) => i.value);
          act(() => {
            auth.setPerms(user, perms);
            local.editing = null;
            ui.toast('Permisos guardados. Se aplican de inmediato.', 'ok');
          });
        }
      });
    },
  };
})();
