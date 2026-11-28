/* Pantalla: acceso por roles. Cada rol solo ve las pantallas de su función. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const ROLE_ICONS = { cliente: 'user', ventas: 'tag', almacen: 'warehouse', repartidor: 'truck', gerencia: 'chart' };
  let picking = false;

  views.login = {
    render() {
      const { ui, data } = VIL;
      const roles = Object.entries(data.roles)
        .map(
          ([key, r]) => `
          <button class="role-btn" data-role="${key}" ${key === 'cliente' ? `aria-expanded="${picking}" aria-controls="client-pick"` : ''}>
            <span class="role-icon">${ui.icon(ROLE_ICONS[key])}</span>
            <span><strong>${r.label}</strong><small>${r.desc}</small></span>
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
                  <button class="btn btn-primary" data-action="enter-client">Ingresar como cliente</button>
                </div>`
              : ''
          }`
        )
        .join('');

      return `<div class="login">
        <main class="login-main">
          <div class="login-card">
            <a class="brand" href="#/" aria-label="Vergara Logistics">
              <span class="brand-mark">${ui.icon('truck')}</span>
              <span class="brand-name">VERGARA <span>LOGISTICS</span></span>
            </a>
            <h1>Ingresar al sistema</h1>
            <p class="muted">Seleccione un rol: cada rol ve solo las pantallas de su función.</p>
            <div class="role-list">${roles}</div>
            <p class="subtle" style="margin-top:18px">Prototipo funcional · los datos se guardan en este navegador.
              <button class="btn btn-ghost btn-sm" data-action="reset">${ui.icon('refresh')}Reiniciar demostración</button>
            </p>
          </div>
        </main>
        <aside class="login-side">
          <p class="subtle" style="color:rgba(255,255,255,.75);letter-spacing:.08em;text-transform:uppercase;font-weight:700">${ui.esc(data.company.name)}</p>
          <h2>Vergara Intelligent Logistics</h2>
          <p>Plataforma integrada para la gestión inteligente de pedidos, inventarios y distribución en Lima Norte.</p>
          <ul>
            <li>${ui.icon('cart')}<span>Pedidos con validación de stock en tiempo real y notificaciones automáticas.</span></li>
            <li>${ui.icon('barcode')}<span>Inventario por código de barras, alertas de reorden y reposición con EOQ.</span></li>
            <li>${ui.icon('route')}<span>Ruta de reparto optimizada con A* y entrega con firma digital y foto.</span></li>
            <li>${ui.icon('sparkles')}<span>Inteligencia artificial que corre en el navegador: demanda, rutas, segmentos, anomalías y riesgo.</span></li>
          </ul>
          <div class="chips">
            <span>Regresión lineal</span><span>A*</span><span>K-Means</span><span>DBSCAN</span><span>Árbol de decisión</span><span>SVM · KNN</span>
          </div>
        </aside>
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
