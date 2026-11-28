/* Pantalla: Almacén (inventario con alertas de reorden y EOQ, código de barras, picking e historial). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const local = { tab: 'inventario', filter: 'todos', q: '', dir: 1, code: '', qty: 1 };

  function inventoryTab() {
    const { ui, store, services } = VIL;
    const inv = services.inventory;
    const fc = services.forecast;
    const q = services.orders.normalize(local.q);
    const rows = store
      .products()
      .map((p) => ({ p, st: inv.status(p) }))
      .filter(({ st }) => local.filter === 'todos' || (local.filter === 'reordenar' ? ['reordenar', 'agotado'].includes(st.key) : st.key === local.filter))
      .filter(({ p }) => !q || services.orders.normalize(`${p.name} ${p.barcode} ${p.category}`).includes(q))
      .sort((a, b) => {
        const rank = { agotado: 0, reordenar: 1, atencion: 2, ok: 3 };
        return rank[a.st.key] - rank[b.st.key] || a.p.name.localeCompare(b.p.name);
      });
    const count = (k) =>
      store.products().filter((p) => {
        const s = inv.status(p).key;
        return k === 'todos' || (k === 'reordenar' ? ['reordenar', 'agotado'].includes(s) : s === k);
      }).length;
    const chips = [
      ['todos', 'Todos'],
      ['reordenar', 'Reordenar'],
      ['atencion', 'Atención'],
      ['ok', 'OK'],
    ]
      .map(([k, l]) => `<button class="chip" data-action="filter" data-filter="${k}" aria-pressed="${local.filter === k}">${l} <b>${count(k)}</b></button>`)
      .join('');

    return `
      <div class="toolbar">
        <div class="chips" role="group" aria-label="Filtrar por estado">${chips}</div>
        <label class="search"><span class="sr-only">Buscar producto</span>${ui.icon('search')}
          <input class="input" id="inv-search" type="search" placeholder="Buscar producto o código" value="${ui.esc(local.q)}" data-action="search" autocomplete="off">
        </label>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Producto</th><th>Stock</th><th class="r">Reorden</th>
            <th class="r hide-sm" title="Demanda a 30 días estimada con regresión lineal">Demanda 30 d (IA)</th>
            <th class="r hide-sm">Cobertura</th><th class="r">EOQ sugerido</th><th>Estado</th>
          </tr></thead>
          <tbody>${
            rows
              .map(({ p, st }) => {
                const cov = fc.coverageDays(p.id);
                return `<tr>
                  <td><div class="row-title">${ui.esc(p.name)}</div><div class="row-sub mono">${p.barcode}</div></td>
                  <td class="stock-cell"><b class="num">${ui.num(p.stock)}</b> <span class="subtle">und</span>${ui.stockMeter(p.stock, p.reorderPoint, st.tone)}</td>
                  <td class="r">${p.reorderPoint}</td>
                  <td class="r hide-sm">${ui.num(fc.demand30(p.id))}</td>
                  <td class="r hide-sm">${cov === Infinity ? '—' : `${Math.floor(cov)} días`}</td>
                  <td class="r"><b>${ui.num(inv.eoq(p.id))}</b></td>
                  <td>${ui.badge(st.tone, st.label)}</td>
                </tr>`;
              })
              .join('') || '<tr><td colspan="7" class="empty">Sin resultados.</td></tr>'
          }</tbody>
        </table>
      </div>
      <p class="subtle" style="margin-top:10px">EOQ = √(2·D·S / H) · D: demanda anual proyectada por la IA · S: ${ui.money(VIL.data.params.orderCost)} por pedido · H: ${
        VIL.data.params.holdingRate * 100
      } % del costo unitario al año. La línea vertical en cada barra marca el punto de reorden.</p>`;
  }

  function pickingTab(can) {
    const { ui, services } = VIL;
    const pending = services.orders.list({ status: 'pendiente' }).reverse();
    if (!pending.length) return '<p class="empty">No hay pedidos por preparar. ¡Todo al día!</p>';
    return `<ul class="list">${pending
      .map((o) => {
        const c = VIL.store.customer(o.customerId);
        return `<li><div class="list-row">
            <div><b>#${o.id} · ${ui.esc(c.name)}</b> <span class="subtle">${ui.ago(o.createdAt)}</span><div class="row-sub">${ui.esc(services.orders.summary(o))}</div></div>
            <div style="display:flex;gap:8px;align-items:center">${ui.riskBadge(o.risk)}
              ${can('almacen.picking') ? `<button class="btn btn-primary btn-sm" data-action="prepare" data-id="${o.id}">${ui.icon('check')}Marcar como preparado</button>` : ui.badge('neutral', 'Solo lectura', 'lock')}</div>
          </div></li>`;
      })
      .join('')}</ul>`;
  }

  function historyTab() {
    const { ui, store, services } = VIL;
    const moves = services.inventory.movements(40);
    return `<div class="table-wrap"><table>
      <thead><tr><th>Producto</th><th>Motivo</th><th class="hide-sm">Fecha</th><th class="r">Cantidad</th><th class="r">Saldo</th></tr></thead>
      <tbody>${moves
        .map(
          (m) => `<tr>
          <td class="row-title">${ui.esc(store.product(m.productId).name)}</td>
          <td><span class="subtle">${ui.esc(m.reason)}</span></td>
          <td class="hide-sm"><span class="subtle">${ui.dateTime(m.at)}</span></td>
          <td class="r">${m.qty > 0 ? ui.badge('ok', `+${m.qty}`, 'plus') : ui.badge('danger', String(m.qty), 'minus')}</td>
          <td class="r num">${m.balance}</td></tr>`
        )
        .join('')}</tbody></table></div>`;
  }

  views.warehouse = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const can = ctx.can;
      const readOnly = !can('almacen.mover') && !can('almacen.picking') && !can('almacen.reponer');
      const value = can('costos.ver') ? store.products().reduce((s, p) => s + p.stock * p.cost, 0) : null;
      const alerts = services.inventory.alerts();
      const pending = services.orders.list({ status: 'pendiente' }).length;
      const tabs = [
        ['inventario', 'Inventario', 'layers'],
        ['picking', 'Picking', 'box', pending],
        ['historial', 'Historial', 'clock'],
      ]
        .map(
          ([k, l, icon, n]) =>
            `<button role="tab" id="tab-${k}" aria-selected="${local.tab === k}" aria-controls="panel-wh" data-action="tab" data-tab="${k}">${ui.icon(icon)}${l}${
              n ? ` <span class="count">${n}</span>` : ''
            }</button>`
        )
        .join('');
      const body = local.tab === 'picking' ? pickingTab(can) : local.tab === 'historial' ? historyTab() : inventoryTab();

      return `
      <div class="page-head">
        <div><h1>Almacén</h1><p>Stock en tiempo real, reposición inteligente y preparación de pedidos.</p></div>
        <div class="head-actions">${value != null ? `<span class="value-chip">${ui.icon('tag')}Inventario valorizado: <b>${ui.money(value)}</b></span>` : ''}${readOnly ? ui.badge('neutral', 'Vista de solo lectura', 'lock') : ''}</div>
      </div>
      ${
        alerts.length
          ? `<div class="alert alert-danger" role="alert">${ui.icon('alert')}
              <span class="grow">${alerts.length} producto${alerts.length > 1 ? 's' : ''} en o bajo el punto de reorden
              <span class="muted">· ${alerts.map((p) => ui.esc(p.name)).join(', ')}</span></span>
              ${can('almacen.reponer') ? `<button class="btn btn-primary" data-action="replenish">${ui.icon('refresh')}Generar reposición (EOQ)</button>` : ''}</div>`
          : `<div class="alert alert-ok">${ui.icon('checkCircle')}<span class="grow">Todo el stock está sobre el punto de reorden.</span></div>`
      }
      ${can('almacen.mover') ? `<section class="card" aria-labelledby="scan-h" style="margin-bottom:16px">
        <div class="card-head"><h2 id="scan-h">${ui.icon('barcode')}Registrar movimiento por código de barras</h2>
          <span class="subtle">Funciona con lectores USB: escanee y presione Enter.</span></div>
        <form class="form-row" data-action="scan" autocomplete="off">
          <label class="field" style="flex:2;min-width:220px">Código de barras
            <input class="input mono" id="scan-code" list="barcodes" inputmode="numeric" placeholder="775…" value="${ui.esc(local.code)}" required>
            <datalist id="barcodes">${store.products().map((p) => `<option value="${p.barcode}">${ui.esc(p.name)}</option>`).join('')}</datalist>
          </label>
          <div class="field">Tipo
            <div class="segmented" role="group" aria-label="Tipo de movimiento">
              <button type="button" data-action="dir" data-dir="1" aria-pressed="${local.dir === 1}">${ui.icon('plus')}Entrada</button>
              <button type="button" data-action="dir" data-dir="-1" aria-pressed="${local.dir === -1}">${ui.icon('minus')}Salida</button>
            </div>
          </div>
          <label class="field" style="max-width:120px">Cantidad
            <input class="input" id="scan-qty" type="number" min="1" step="1" value="${local.qty}" required>
          </label>
          <button class="btn btn-primary" type="submit">${ui.icon('check')}Registrar</button>
          <button class="btn" type="button" data-action="simulate" title="Simula la lectura de un código">${ui.icon('barcode')}Simular escaneo</button>
        </form>
      </section>` : ''}
      <section class="card">
        <div class="tabs-inline" role="tablist" aria-label="Secciones del almacén">${tabs}</div>
        <div id="panel-wh" role="tabpanel" aria-labelledby="tab-${local.tab}">${body}</div>
      </section>`;
    },

    mount(root, ctx) {
      const { services, ui, store } = VIL;
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        switch (el.dataset.action) {
          case 'tab':
            local.tab = el.dataset.tab;
            return ctx.app.render();
          case 'filter':
            local.filter = el.dataset.filter;
            return ctx.app.render();
          case 'dir':
            local.dir = Number(el.dataset.dir);
            return ctx.app.render();
          case 'simulate': {
            const ps = store.products();
            const p = ps[Math.floor(Math.random() * ps.length)];
            local.code = p.barcode;
            ctx.app.render();
            const input = document.getElementById('scan-qty');
            if (input) input.focus();
            return ui.toast(`Código leído: ${p.barcode} (${p.name}).`, 'info');
          }
          case 'replenish': {
            const res = services.inventory.replenish();
            const total = res.reduce((s, r) => s + r.qty, 0);
            return ui.toast(`Reposición ${res[0] ? res[0].po : ''}: ${res.length} producto(s), ${ui.num(total)} unidades ingresadas según EOQ.`, 'ok');
          }
          case 'prepare': {
            try {
              const o = services.orders.prepare(el.dataset.id);
              ui.toast(`Pedido #${o.id} listo. Se agregó a la ruta de reparto y se notificó al cliente.`, 'ok');
            } catch (err) {
              ui.toast(err.message, 'danger');
            }
            return;
          }
          default:
        }
      });

      root.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = root.querySelector('#scan-code').value.trim();
        const qty = Math.trunc(Number(root.querySelector('#scan-qty').value));
        local.code = code;
        local.qty = qty > 0 ? qty : 1;
        if (!(qty > 0)) return ui.toast('Ingrese una cantidad mayor que cero.', 'danger');
        try {
          const { product, movement } = services.inventory.scan(code, qty * local.dir);
          local.code = '';
          local.qty = 1;
          ctx.app.render();
          const st = services.inventory.status(product);
          ui.toast(`${product.name}: ${movement.qty > 0 ? '+' : ''}${movement.qty} und · saldo ${product.stock}.`, st.key === 'ok' ? 'ok' : 'warn');
          const input = document.getElementById('scan-code');
          if (input) input.focus();
        } catch (err) {
          ui.toast(err.message, 'danger');
        }
      });

      root.addEventListener('input', (e) => {
        if (e.target.dataset.action === 'search') {
          local.q = e.target.value;
          ctx.app.render();
        }
        if (e.target.id === 'scan-code') local.code = e.target.value;
        if (e.target.id === 'scan-qty') local.qty = e.target.value;
      });
    },
  };
})();
