/* Pantalla: Distribución (ruta del día optimizada con A*, mapa y confirmación con firma y foto). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});
  const drafts = {}; // orderId → { receiver, signature, photo }
  const local = { showNN: false, open: null, mapMode: 'google' };

  function draft(id) {
    return (drafts[id] = drafts[id] || { receiver: '', signature: null, photo: null });
  }

  function ready(d) {
    return Boolean(d.receiver.trim() && d.signature && d.photo);
  }

  function mapSVG(plan) {
    const { ui, store, data } = VIL;
    const W = 600;
    const H = 430;
    const pad = 46;
    const pts = [plan.depot, ...plan.stops];
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
    const kx = Math.cos((lat0 * Math.PI) / 180);
    const minX = Math.min(...lngs) * kx;
    const maxX = Math.max(...lngs) * kx;
    const minY = -Math.max(...lats);
    const maxY = -Math.min(...lats);
    const scale = Math.min((W - 2 * pad) / (maxX - minX || 0.01), (H - 2 * pad) / (maxY - minY || 0.01));
    const offX = (W - (maxX - minX) * scale) / 2;
    const offY = (H - (maxY - minY) * scale) / 2;
    const P = (p) => [offX + (p.lng * kx - minX) * scale, offY + (-p.lat - minY) * scale];

    // rejilla de fondo
    let grid = '';
    for (let x = 0; x <= W; x += 50) grid += `<line class="road" x1="${x}" y1="0" x2="${x}" y2="${H}" opacity=".45"/>`;
    for (let y = 0; y <= H; y += 50) grid += `<line class="road" x1="0" y1="${y}" x2="${W}" y2="${y}" opacity=".45"/>`;

    // distritos (centro de los clientes de cada distrito)
    const byDistrict = {};
    data.customers.forEach((c) => (byDistrict[c.district] = (byDistrict[c.district] || []).concat(c)));
    const districts = Object.entries(byDistrict)
      .map(([name, cs]) => {
        const [x, y] = P({ lat: VIL.ml.mean(cs.map((c) => c.lat)), lng: VIL.ml.mean(cs.map((c) => c.lng)) });
        return x > 10 && x < W - 10 && y > 10 && y < H - 10 ? `<text class="district" x="${x}" y="${y + 34}" text-anchor="middle" opacity=".55">${ui.esc(name)}</text>` : '';
      })
      .join('');

    const line = (seq) => seq.map((p, i) => `${i ? 'L' : 'M'}${P(p).map((v) => v.toFixed(1)).join(',')}`).join('');
    const path = line([plan.depot, ...plan.stops, plan.depot]);
    const nnStops = plan.nnOrder.map((id) => plan.stops.find((s) => s.orderId === id));
    const nnPath = local.showNN ? `<path class="route-nn" d="${line([plan.depot, ...nnStops, plan.depot])}"/>` : '';

    const markers = plan.stops
      .map((s) => {
        const [x, y] = P(s);
        const right = x < W - 150;
        return `<g class="stop" tabindex="0" data-tip="${ui.esc(`${s.seq}. ${s.customer.name}\nPedido #${s.orderId} · tramo ${ui.km(s.legKm)}`)}">
          <circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 4}" text-anchor="middle">${s.seq}</text></g>
          <text class="label" x="${right ? x + 15 : x - 15}" y="${y + 4}" text-anchor="${right ? 'start' : 'end'}">${ui.esc(s.customer.name)}</text>`;
      })
      .join('');
    const [dx, dy] = P(plan.depot);
    return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de la ruta de reparto con ${plan.stops.length} paradas">
      ${grid}${districts}${nnPath}<path class="route" d="${path}"/>
      <g class="depot" data-tip="Almacén Vergara (inicio y fin de la ruta)"><rect x="${dx - 9}" y="${dy - 9}" width="18" height="18" rx="3"/></g>
      <text class="label" x="${dx - 14}" y="${dy + 5}" text-anchor="end" style="font-weight:700">Almacén</text>
      ${markers}</svg>`;
  }

  function stopCard(s, isOpen, canDeliver) {
    const { ui, store, services } = VIL;
    const o = store.order(s.orderId);
    const d = draft(s.orderId);
    const check = (ok, label) => ui.badge(ok ? 'ok' : 'neutral', label, ok ? 'checkCircle' : 'clock');
    if (!canDeliver) {
      return `<article class="stop-card stop-compact" data-order="${o.id}">
        <div class="stop-head"><span class="stop-num">${s.seq}</span>
          <div style="flex:1;min-width:0"><b>${ui.esc(s.customer.name)}</b>
            <div class="subtle">Pedido #${o.id} · tramo ${ui.km(s.legKm)} · ${ui.money(o.total)}</div></div>
          ${services.auth.can('pedidos.rastrear') ? `<a class="btn btn-sm" href="#/rastreo/${o.id}">${ui.icon('navigation')}Rastrear</a>` : ui.badge('neutral', 'Solo lectura', 'lock')}
        </div></article>`;
    }
    if (!isOpen) {
      return `<article class="stop-card stop-compact" data-order="${o.id}">
        <div class="stop-head"><span class="stop-num">${s.seq}</span>
          <div style="flex:1;min-width:0"><b>${ui.esc(s.customer.name)}</b>
            <div class="subtle">Pedido #${o.id} · tramo ${ui.km(s.legKm)} · ${ui.money(o.total)}</div></div>
          <button class="btn btn-sm" data-action="open" aria-expanded="false">${ui.icon('pen')}Registrar entrega</button>
        </div></article>`;
    }
    return `<article class="stop-card" data-order="${o.id}">
      <div class="stop-head">
        <span class="stop-num">${s.seq}</span>
        <div style="flex:1;min-width:0">
          <div class="list-row"><b>${ui.esc(s.customer.name)}</b>
            <a class="btn btn-ghost btn-sm" href="${services.tracking.gmaps.openDirections(services.tracking.truck(), s)}" target="_blank" rel="noopener">${ui.icon('navigation')}Navegar con Google Maps</a></div>
          <div class="subtle">Pedido #${o.id} · tramo ${ui.km(s.legKm)} · ${ui.money(o.total)}</div>
          <div class="row-sub">${ui.esc(services.orders.summary(o))}</div>
        </div>
      </div>
      <label class="field">Nombre de quien recibe
        <input class="input" id="recv-${o.id}" data-action="receiver" value="${ui.esc(d.receiver)}" placeholder="Ej.: Rosa Quispe" autocomplete="off">
      </label>
      <div class="field">
        <span style="display:flex;justify-content:space-between;align-items:center">Firma digital
          <button type="button" class="btn btn-ghost btn-sm" data-action="clear-sign">${ui.icon('x')}Borrar</button></span>
        <canvas class="sign-pad ${d.signature ? 'signed' : ''}" width="600" height="220" data-action="sign" aria-label="Recuadro para firmar con el dedo o el mouse"></canvas>
      </div>
      <div class="photo-row">
        <label class="btn btn-sm file-btn">${ui.icon('camera')}${d.photo ? 'Cambiar foto' : 'Tomar foto de entrega'}
          <input type="file" accept="image/*" capture="environment" data-action="photo"></label>
        ${d.photo ? `<img src="${d.photo}" alt="Foto de entrega del pedido #${o.id}">` : ''}
      </div>
      <div class="checklist">${check(d.receiver.trim(), 'Nombre')}${check(d.signature, 'Firma')}${check(d.photo, 'Foto')}</div>
      <button class="btn btn-primary" data-action="deliver" ${ready(d) ? '' : 'disabled'}>${ui.icon('check')}Confirmar entrega</button>
    </article>`;
  }

  views.delivery = {
    render(ctx) {
      const { ui, services, store } = VIL;
      const plan = services.routes.plan();
      const canDeliver = ctx.can('reparto.entregar');
      const canGps = ctx.can('reparto.gps');
      const tr = services.tracking;
      const truck = tr.truck();
      const gpsOn = tr.isSharing();
      const next = plan.stops[0];
      const fullRoute = plan.stops.length ? tr.gmaps.openDirections(plan.depot, plan.depot, plan.stops) : '';
      const delivered = store.state.orders.filter((o) => o.status === 'entregado').sort((a, b) => b.deliveredAt - a.deliveredAt);
      // por defecto se abre la siguiente parada de la ruta
      const openId = plan.stops.some((s) => s.orderId === local.open) ? local.open : plan.stops.length ? plan.stops[0].orderId : null;
      return `
      <div class="page-head">
        <div><h1>Distribución</h1><p>Ruta del día optimizada con A*, navegación con Google Maps y entregas con firma y foto.</p></div>
        <div class="head-actions">
          ${
            canGps
              ? `<button class="btn-pill ${gpsOn ? 'btn-pill-gold' : 'btn-pill-light'}" data-action="gps">${ui.icon('navigation')}${gpsOn ? 'Compartiendo GPS · detener' : 'Compartir mi ubicación (GPS)'}</button>`
              : ''
          }
          ${fullRoute ? `<a class="btn-pill" href="${fullRoute}" target="_blank" rel="noopener">${ui.icon('map')}Abrir ruta completa en Google Maps</a>` : ''}
        </div>
      </div>
      ${
        store.state.gps && truck.source === 'gps'
          ? `<div class="alert alert-ok">${ui.icon('navigation')}<span class="grow">GPS en vivo: ${truck.lat.toFixed(5)}, ${truck.lng.toFixed(5)} · precisión ±${truck.accuracy} m · ${ui.ago(truck.at)}. Los clientes lo ven en "Rastrear pedido".</span></div>`
          : ''
      }
      <div class="grid grid-2">
        <section class="card sticky-aside" aria-labelledby="route-h">
          <div class="card-head"><h2 id="route-h">${ui.icon('route')}Ruta optimizada (${ui.esc(plan.method)})</h2>
            ${plan.stops.length > 1 ? `<button class="chip" data-action="toggle-nn" aria-pressed="${local.showNN}">Comparar con vecino más cercano</button>` : ''}</div>
          ${
            plan.stops.length
              ? `<div class="metric-row">
                  <div class="metric"><span>Distancia total</span><strong>${ui.km(plan.distance)}</strong></div>
                  <div class="metric"><span>Paradas</span><strong>${plan.stops.length}</strong></div>
                  <div class="metric"><span>Ahorro vs. vecino más cercano</span><strong>${ui.pct(plan.saving, 1)}</strong></div>
                  <div class="metric"><span>Costo estimado</span><strong>${ui.money(plan.cost)}</strong></div>
                </div>
                <div class="segmented" role="tablist" aria-label="Tipo de mapa" style="margin-bottom:10px">
                  <button role="tab" data-action="map-mode" data-mode="google" aria-pressed="${local.mapMode === 'google'}">${ui.icon('pin')}Google Maps</button>
                  <button role="tab" data-action="map-mode" data-mode="ruta" aria-pressed="${local.mapMode === 'ruta'}">${ui.icon('route')}Ruta completa (A*)</button>
                </div>
                ${
                  local.mapMode === 'google' && next
                    ? `<div class="gmap"><iframe title="Google Maps: camino a la siguiente parada" src="${tr.gmaps.embedDirections(truck, next)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
                       <p class="subtle" style="margin-top:6px">${ui.icon('navigation')} Camino desde ${ui.esc(truck.source === 'gps' ? 'su ubicación GPS' : truck.label.toLowerCase())} hasta la parada 1: <b>${ui.esc(next.customer.name)}</b>.</p>`
                    : mapSVG(plan)
                }
                <p class="subtle" style="margin-top:8px">Sale y vuelve al almacén. Vecino más cercano: ${ui.km(plan.nnDistance)} (${
                  local.showNN ? 'línea punteada' : 'actívelo para verlo en el mapa'
                }). A* exploró ${ui.num(plan.expanded)} estados en ${plan.ms.toFixed(1)} ms.</p>`
              : '<p class="empty">No hay pedidos listos para repartir. Cuando almacén marque un pedido como preparado aparecerá aquí.</p>'
          }
        </section>
        <section class="stack" aria-label="Paradas">
          <div class="card">
            <div class="card-head"><h2>${ui.icon('pin')}Paradas</h2><span class="subtle">${plan.stops.length} pendiente(s)</span></div>
            <div class="stack" style="gap:10px">${
              plan.stops.map((s) => stopCard(s, s.orderId === openId, canDeliver)).join('') || '<p class="empty">Sin paradas pendientes.</p>'
            }</div>
          </div>
          <div class="card">
            <div class="card-head"><h2>${ui.icon('checkCircle')}Entregas realizadas</h2></div>
            ${
              delivered.length
                ? `<ul class="list">${delivered
                    .slice(0, 8)
                    .map(
                      (o) => `<li class="list-row"><div><b>#${o.id} · ${ui.esc(store.customer(o.customerId).name)}</b>
                        <div class="subtle">Recibió ${ui.esc(o.delivery ? o.delivery.receiver : '—')} · ${ui.ago(o.deliveredAt)}</div></div>
                        ${o.delivery && o.delivery.photo ? `<img src="${o.delivery.photo}" alt="Foto de entrega #${o.id}" width="44" height="44" style="border-radius:8px;object-fit:cover">` : ui.statusBadge('entregado')}</li>`
                    )
                    .join('')}</ul>`
                : '<p class="empty">Aún no hay entregas.</p>'
            }
          </div>
        </section>
      </div>`;
    },

    mount(root, ctx) {
      const { services, ui } = VIL;
      const orderOf = (el) => Number(el.closest('[data-order]').dataset.order);

      // firma: restaurar trazos guardados y habilitar dibujo
      root.querySelectorAll('canvas.sign-pad').forEach((cv) => {
        const id = orderOf(cv);
        const d = draft(id);
        const g = cv.getContext('2d');
        g.lineWidth = 3.2;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = '#1a2b6d'; // tinta azul sobre "papel" claro en ambos modos
        if (d.signature) {
          const img = new Image();
          img.onload = () => g.drawImage(img, 0, 0);
          img.src = d.signature;
        }
        let drawing = false;
        const pos = (e) => {
          const r = cv.getBoundingClientRect();
          return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height];
        };
        cv.addEventListener('pointerdown', (e) => {
          drawing = true;
          cv.setPointerCapture(e.pointerId);
          g.beginPath();
          g.moveTo(...pos(e));
          g.lineTo(...pos(e).map((v) => v + 0.1));
          g.stroke();
        });
        cv.addEventListener('pointermove', (e) => {
          if (!drawing) return;
          g.lineTo(...pos(e));
          g.stroke();
        });
        const end = () => {
          if (!drawing) return;
          drawing = false;
          d.signature = cv.toDataURL('image/png');
          ctx.app.render();
        };
        cv.addEventListener('pointerup', end);
        cv.addEventListener('pointercancel', end);
      });

      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        if (el.dataset.action === 'map-mode') {
          local.mapMode = el.dataset.mode;
          ctx.app.render();
        }
        if (el.dataset.action === 'gps') {
          const tr = services.tracking;
          if (tr.isSharing()) {
            tr.stopGps();
            ui.toast('Dejó de compartir su ubicación.', 'info');
            return ctx.app.render();
          }
          let first = true;
          tr.startGps(
            () => {
              if (first) {
                first = false;
                ui.toast('Ubicación GPS compartida. Los clientes verán al repartidor en el mapa.', 'ok');
                ctx.app.render();
              }
            },
            (msg) => {
              ui.toast(msg, 'danger');
              ctx.app.render();
            }
          );
          ui.toast('Solicitando permiso de ubicación…', 'info');
          return;
        }
        if (el.dataset.action === 'toggle-nn') {
          local.showNN = !local.showNN;
          ctx.app.render();
        }
        if (el.dataset.action === 'open') {
          local.open = orderOf(el);
          ctx.app.render();
          const input = document.getElementById(`recv-${local.open}`);
          if (input) input.focus();
        }
        if (el.dataset.action === 'clear-sign') {
          draft(orderOf(el)).signature = null;
          ctx.app.render();
        }
        if (el.dataset.action === 'deliver') {
          const id = orderOf(el);
          try {
            const o = services.orders.deliver(id, draft(id));
            delete drafts[id];
            ui.toast(`Entrega del pedido #${o.id} confirmada. Se notificó al cliente.`, 'ok');
          } catch (err) {
            ui.toast(err.message, 'danger');
          }
        }
      });

      root.addEventListener('input', (e) => {
        if (e.target.dataset.action !== 'receiver') return;
        const card = e.target.closest('[data-order]');
        const d = draft(orderOf(e.target));
        d.receiver = e.target.value;
        // actualiza solo el estado del botón y la lista de verificación (sin perder el foco)
        card.querySelector('[data-action="deliver"]').disabled = !ready(d);
        const first = card.querySelector('.checklist .badge');
        first.className = `badge badge-${d.receiver.trim() ? 'ok' : 'neutral'}`;
        first.innerHTML = `${ui.icon(d.receiver.trim() ? 'checkCircle' : 'clock')}Nombre`;
      });

      root.addEventListener('change', (e) => {
        if (e.target.dataset.action !== 'photo' || !e.target.files[0]) return;
        const id = orderOf(e.target);
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const max = 480;
            const k = Math.min(1, max / Math.max(img.width, img.height));
            const cv = document.createElement('canvas');
            cv.width = Math.round(img.width * k);
            cv.height = Math.round(img.height * k);
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            draft(id).photo = cv.toDataURL('image/jpeg', 0.6);
            ctx.app.render();
          };
          img.onerror = () => ui.toast('No se pudo leer la imagen.', 'danger');
          img.src = reader.result;
        };
        reader.readAsDataURL(e.target.files[0]);
      });
    },
  };
})();
