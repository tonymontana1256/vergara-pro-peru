/* Utilidades de interfaz: formato, íconos, mensajes emergentes, tooltips y gráficos SVG accesibles. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});

  const moneyFmt = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
  const numFmt = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
  const dec1 = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const ui = {
    esc(v) {
      return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    },
    money: (v) => moneyFmt.format(v || 0).replace(/ /g, ' ').replace('PEN', 'S/'),
    num: (v) => numFmt.format(v || 0),
    dec1: (v) => dec1.format(v || 0),
    pct: (v, digits = 0) => `${(v * 100).toFixed(digits)} %`,
    km: (v) => `${dec1.format(v || 0)} km`,
    time(ts) {
      return new Date(ts).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    },
    dateTime(ts) {
      const d = new Date(ts);
      return `${d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' })} ${ui.time(ts)}`;
    },
    shortDate(ts) {
      return new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
    },
    duration(min) {
      if (min == null || isNaN(min)) return '—';
      if (min < 1) return `${Math.max(1, Math.round(min * 60))} s`;
      if (min < 90) return `${dec1.format(min)} min`;
      return `${dec1.format(min / 60)} h`;
    },
    ago(ts) {
      const m = (Date.now() - ts) / 60000;
      if (m < 1) return 'hace un momento';
      if (m < 60) return `hace ${Math.round(m)} min`;
      if (m < 1440) return `hace ${Math.round(m / 60)} h`;
      return ui.dateTime(ts);
    },
  };

  /* ---------- Íconos (trazos simples 24×24) ---------- */
  const paths = {
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 8H6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
    truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    warehouse: '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    alertCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    barcode: '<path d="M3 5v14M6 5v14M10 5v14M13 5v14M17 5v14M21 5v14M8 5v14M19 5v14"/>',
    camera: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
    pen: '<path d="M16 3l5 5L8 21H3v-5z"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
    tag: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    external: '<path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.3 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    sheet: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h8M12 11v8"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    navigation: '<path d="m3 11 19-8-8 19-2-8z"/>',
    userPlus: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  };

  ui.icon = function (name, cls = '') {
    return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name] || ''}</svg>`;
  };

  /** Etiqueta de estado: siempre ícono + texto (nunca solo color). */
  ui.badge = function (tone, text, iconName) {
    const icons = { ok: 'checkCircle', warn: 'alert', danger: 'alertCircle', info: 'info', neutral: 'clock', brand: 'sparkles' };
    return `<span class="badge badge-${tone}">${ui.icon(iconName || icons[tone] || 'info')}${ui.esc(text)}</span>`;
  };

  ui.orderStatus = {
    pendiente: { label: 'Pendiente', tone: 'warn', icon: 'clock' },
    listo: { label: 'Listo', tone: 'info', icon: 'box' },
    entregado: { label: 'Entregado', tone: 'ok', icon: 'checkCircle' },
  };

  ui.statusBadge = function (status) {
    const s = ui.orderStatus[status] || { label: status, tone: 'neutral' };
    return ui.badge(s.tone, s.label, s.icon);
  };

  ui.riskBadge = function (risk) {
    if (!risk) return '';
    const tone = { Bajo: 'ok', Medio: 'warn', Alto: 'danger' }[risk] || 'neutral';
    return ui.badge(tone, `Riesgo ${risk.toLowerCase()}`, 'shield');
  };

  /** Seguimiento por estados del pedido (Pendiente → Listo → Entregado). */
  ui.stepper = function (status) {
    const steps = ['pendiente', 'listo', 'entregado'];
    const cur = steps.indexOf(status);
    return `<ol class="stepper" aria-label="Seguimiento del pedido">${steps
      .map((s, i) => {
        const st = i < cur ? 'done' : i === cur ? 'current' : 'todo';
        const label = ui.orderStatus[s].label;
        return `<li class="step step-${st}" ${i === cur ? 'aria-current="step"' : ''}><span class="dot">${
          i <= cur ? ui.icon('check') : ''
        }</span><span>${label}</span></li>`;
      })
      .join('')}</ol>`;
  };

  /* ---------- Mensajes emergentes ---------- */
  ui.toast = function (text, tone = 'info') {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = `toast toast-${tone}`;
    el.setAttribute('role', tone === 'danger' ? 'alert' : 'status');
    const icon = { ok: 'checkCircle', warn: 'alert', danger: 'alertCircle', info: 'bell' }[tone] || 'bell';
    el.innerHTML = `${ui.icon(icon)}<span>${ui.esc(text)}</span>`;
    host.appendChild(el);
    while (host.children.length > 3) host.firstElementChild.remove();
    setTimeout(() => el.classList.add('leaving'), 4200);
    setTimeout(() => el.remove(), 4600);
  };

  /* ---------- Tooltip global para gráficos (data-tip) ---------- */
  ui.installTooltips = function () {
    const tip = document.getElementById('tooltip');
    if (!tip) return;
    const show = (target, x, y) => {
      tip.innerHTML = target.getAttribute('data-tip');
      tip.hidden = false;
      const r = tip.getBoundingClientRect();
      let left = x + 14;
      let top = y + 14;
      if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
      if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
      tip.style.left = `${Math.max(8, left)}px`;
      tip.style.top = `${Math.max(8, top)}px`;
    };
    document.addEventListener('pointermove', (e) => {
      const t = e.target.closest && e.target.closest('[data-tip]');
      if (t) show(t, e.clientX, e.clientY);
      else tip.hidden = true;
    });
    document.addEventListener('focusin', (e) => {
      const t = e.target.closest && e.target.closest('[data-tip]');
      if (t) {
        const r = t.getBoundingClientRect();
        show(t, r.right, r.top);
      }
    });
    document.addEventListener('focusout', () => (tip.hidden = true));
    document.addEventListener('scroll', () => (tip.hidden = true), true);
  };

  /* ---------- Gráficos ---------- */

  /** Barras horizontales (una serie). rows: [{label, value, valueText, aside, tip}] */
  ui.hbars = function (rows, { max, color = 'var(--brand)', ariaLabel = '' } = {}) {
    const top = max || Math.max(1, ...rows.map((r) => r.value));
    return `<div class="hbars" role="list" aria-label="${ui.esc(ariaLabel)}">${rows
      .map((r) => {
        const w = Math.max(0, Math.min(100, (r.value / top) * 100));
        return `<div class="hbar" role="listitem" tabindex="0" data-tip="${ui.esc(r.tip || `${r.label}: ${r.valueText ?? r.value}`)}">
          <span class="hbar-label">${ui.esc(r.label)}</span>
          <span class="hbar-track"><span class="hbar-fill" style="width:${w}%;background:${r.color || color}"></span></span>
          <span class="hbar-value">${ui.esc(r.valueText ?? ui.num(r.value))}</span>
          ${r.aside ? `<span class="hbar-aside">${r.aside}</span>` : ''}
        </div>`;
      })
      .join('')}</div>`;
  };

  function niceTicks(min, max, count = 4) {
    if (max === min) max = min + 1;
    const span = max - min;
    const step0 = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const start = Math.floor(min / step) * step;
    const ticks = [];
    for (let v = start; v <= max + step * 0.5; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    return ticks;
  }

  /**
   * Gráfico de líneas. series: [{name, color, dashed, points:[{x, y, tip}]}]
   * xTicks: [{x, label}]
   */
  ui.lineChart = function ({ series, xTicks = [], yFormat = ui.num, height = 240, ariaLabel = '', xBand }) {
    const W = 640;
    const H = height;
    const m = { t: 14, r: 16, b: 28, l: 44 };
    const all = series.flatMap((s) => s.points);
    const xs = all.map((p) => p.x);
    const ys = all.map((p) => p.y);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const ticks = niceTicks(Math.min(0, ...ys), Math.max(...ys));
    const yMin = ticks[0];
    const yMax = ticks[ticks.length - 1];
    const sx = (x) => m.l + ((x - xMin) / (xMax - xMin || 1)) * (W - m.l - m.r);
    const sy = (y) => H - m.b - ((y - yMin) / (yMax - yMin || 1)) * (H - m.t - m.b);

    const grid = ticks
      .map(
        (t) =>
          `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${sy(t)}" y2="${sy(t)}"/><text class="tick" x="${m.l - 8}" y="${sy(t) + 4}" text-anchor="end">${ui.esc(yFormat(t))}</text>`
      )
      .join('');
    const xt = xTicks
      .map((t) => `<text class="tick" x="${sx(t.x)}" y="${H - 8}" text-anchor="middle">${ui.esc(t.label)}</text>`)
      .join('');
    const band = xBand
      ? `<rect class="band" x="${sx(xBand.from)}" y="${m.t}" width="${sx(xBand.to) - sx(xBand.from)}" height="${H - m.t - m.b}"/><text class="tick" x="${(sx(xBand.from) + sx(xBand.to)) / 2}" y="${m.t + 12}" text-anchor="middle">${ui.esc(xBand.label)}</text>`
      : '';
    const lines = series
      .map((s) => {
        const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
        const dots = s.points
          .filter((p) => p.tip)
          .map(
            (p) =>
              `<circle class="hit" cx="${sx(p.x)}" cy="${sy(p.y)}" r="9" data-tip="${ui.esc(p.tip)}"/><circle class="dot" cx="${sx(p.x)}" cy="${sy(p.y)}" r="${s.dotR || 0}" fill="${s.color}"/>`
          )
          .join('');
        return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${
          s.dashed ? 'stroke-dasharray="6 5"' : ''
        }/>${dots}`;
      })
      .join('');
    const legend =
      series.length > 1
        ? `<div class="legend">${series
            .map(
              (s) =>
                `<span><svg width="22" height="10" aria-hidden="true"><line x1="1" x2="21" y1="5" y2="5" stroke="${s.color}" stroke-width="2.5" ${
                  s.dashed ? 'stroke-dasharray="5 4"' : ''
                }/></svg>${ui.esc(s.name)}</span>`
            )
            .join('')}</div>`
        : '';
    return `${legend}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui.esc(ariaLabel)}" preserveAspectRatio="none">
      <line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${sy(yMin)}" y2="${sy(yMin)}"/>${band}${grid}${xt}${lines}</svg>`;
  };

  const shapes = {
    circle: (x, y, c) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${c}"/>`,
    square: (x, y, c) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" rx="1.5" fill="${c}"/>`,
    triangle: (x, y, c) => `<path d="M${x},${y - 6.5} L${x + 6.5},${y + 5} L${x - 6.5},${y + 5}Z" fill="${c}"/>`,
    diamond: (x, y, c) => `<path d="M${x},${y - 7} L${x + 7},${y} L${x},${y + 7} L${x - 7},${y}Z" fill="${c}"/>`,
  };
  ui.shapeSwatch = (shape, color) => `<svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">${shapes[shape](0, 0, color)}</svg>`;

  /** Dispersión con forma + color por grupo (identidad nunca solo por color). Ejes lineales o logarítmicos. */
  ui.scatter = function ({ points, groups, xLabel, yLabel, xFormat = ui.num, yFormat = ui.num, height = 260, ariaLabel = '', logX = false, logY = false }) {
    const W = 640;
    const H = height;
    const m = { t: 12, r: 16, b: 40, l: 60 };
    const axis = (vals, log) => {
      if (log) {
        const t = vals.map((v) => Math.log10(Math.max(1, v)));
        const lo = Math.floor(Math.min(...t));
        const hi = Math.ceil(Math.max(...t));
        const ticks = [];
        for (let e = lo; e <= Math.max(hi, lo + 1); e++) ticks.push(e);
        return { f: (v) => Math.log10(Math.max(1, v)), ticks, label: (t) => Math.pow(10, t) };
      }
      const ticks = niceTicks(0, Math.max(...vals));
      return { f: (v) => v, ticks, label: (t) => t };
    };
    const ax = axis(points.map((p) => p.x), logX);
    const ay = axis(points.map((p) => p.y), logY);
    const x0 = ax.ticks[0];
    const x1 = ax.ticks[ax.ticks.length - 1];
    const y0 = ay.ticks[0];
    const y1 = ay.ticks[ay.ticks.length - 1];
    const sx = (v) => m.l + ((ax.f(v) - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const sy = (v) => H - m.b - ((ay.f(v) - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
    const gy = (t) => H - m.b - ((t - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
    const gx = (t) => m.l + ((t - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const grid =
      ay.ticks
        .map((t) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${gy(t)}" y2="${gy(t)}"/><text class="tick" x="${m.l - 8}" y="${gy(t) + 4}" text-anchor="end">${ui.esc(yFormat(ay.label(t)))}</text>`)
        .join('') +
      ax.ticks.map((t) => `<text class="tick" x="${gx(t)}" y="${H - m.b + 16}" text-anchor="middle">${ui.esc(xFormat(ax.label(t)))}</text>`).join('');
    const marks = points
      .map((p) => {
        const g = groups[p.group];
        const x = sx(p.x);
        const y = sy(p.y);
        return `<g class="mark" tabindex="0" data-tip="${ui.esc(p.tip)}"><circle class="hit" cx="${x}" cy="${y}" r="11"/>${shapes[g.shape](x, y, g.color)}</g>`;
      })
      .join('');
    const legend = `<div class="legend">${groups
      .map((g) => `<span>${ui.shapeSwatch(g.shape, g.color)}${ui.esc(g.name)}${g.count != null ? ` <b>${g.count}</b>` : ''}</span>`)
      .join('')}</div>`;
    return `${legend}<svg class="chart scatter" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui.esc(ariaLabel)}">
      <line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/>${grid}
      <text class="axis-title" x="${(W + m.l) / 2}" y="${H - 6}" text-anchor="middle">${ui.esc(xLabel)}</text>
      <text class="axis-title" transform="translate(14 ${(H - m.b) / 2}) rotate(-90)" text-anchor="middle">${ui.esc(yLabel)}</text>
      ${marks}</svg>`;
  };

  /** Barra de stock frente al punto de reorden (mejora pedida en la validación con usuarios). */
  ui.stockMeter = function (stock, reorderPoint, tone) {
    const max = Math.max(stock, reorderPoint * 2, 1);
    const w = Math.min(100, (stock / max) * 100);
    const mark = Math.min(100, (reorderPoint / max) * 100);
    return `<span class="meter meter-${tone}" aria-hidden="true"><span class="meter-fill" style="width:${w}%"></span><span class="meter-mark" style="left:${mark}%"></span></span>`;
  };

  /* ---------- Tienda: ilustraciones, precios y entregas ---------- */

  function mix(hex, target, amt) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (target - v) * amt));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  const shade = (hex, amt) => mix(hex, 0, amt);
  const tint = (hex, amt) => mix(hex, 255, amt);
  function isLight(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
  }

  function label(a, x, y, w, h, bg) {
    const fill = bg || a.accent;
    const ink = isLight(fill) ? '#1c1c1c' : '#ffffff';
    const fs = Math.min(12, (w - 6) / (a.label.length * 0.66));
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}"/>
      <text x="${x + w / 2}" y="${y + h / 2 + (h > 24 ? -1 : 3)}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="800" fill="${ink}" font-family="system-ui,sans-serif" letter-spacing=".3">${ui.esc(a.label)}</text>
      ${h > 24 ? `<text x="${x + w / 2}" y="${y + h / 2 + 10}" text-anchor="middle" font-size="7.5" font-weight="700" fill="${ink}" opacity=".85" font-family="system-ui,sans-serif">${ui.esc(a.size)}</text>` : ''}`;
  }

  const drawers = {
    bag(a, g) {
      return `<path d="M28 28 C30 22 90 22 92 28 L99 100 C99 109 21 109 21 100 Z" fill="url(#${g})" stroke="${shade(a.body, 0.28)}" stroke-width="1.2"/>
        <path d="M30 28 L33 13 L87 13 L90 28 Z" fill="${shade(a.body, 0.06)}" stroke="${shade(a.body, 0.28)}" stroke-width="1.2"/>
        <polyline points="33,13 37,17 41,13 45,17 49,13 53,17 57,13 61,17 65,13 69,17 73,13 77,17 81,13 85,17 87,13" fill="none" stroke="${shade(a.body, 0.3)}" stroke-width="1"/>
        ${label(a, 31, 50, 58, 34)}`;
    },
    pouch(a, g) {
      return `<path d="M31 20 L89 20 L95 100 Q60 110 25 100 Z" fill="url(#${g})" stroke="${shade(a.body, 0.3)}" stroke-width="1.2"/>
        <rect x="31" y="13" width="58" height="9" rx="2" fill="${shade(a.body, 0.15)}"/>
        <circle cx="60" cy="31" r="3" fill="#fff" opacity=".7"/>
        ${label(a, 31, 48, 58, 34)}`;
    },
    bottle(a, g) {
      const top = a.tall ? 30 : 42;
      const light = isLight(a.body);
      return `<rect x="52" y="${top - 22}" width="16" height="13" rx="2" fill="${tint(a.body, 0.25)}" stroke="${shade(a.body, 0.3)}"/>
        <rect x="50" y="${top - 30}" width="20" height="9" rx="2.5" fill="${a.accent}"/>
        <path d="M44 ${top + 6} Q44 ${top - 6} 53 ${top - 9} L67 ${top - 9} Q76 ${top - 6} 76 ${top + 6} Z" fill="url(#${g})" stroke="${shade(a.body, 0.3)}"/>
        <rect x="40" y="${top + 4}" width="40" height="${106 - top}" rx="9" fill="url(#${g})" stroke="${shade(a.body, light ? 0.3 : 0.4)}" stroke-width="1.2"/>
        <rect x="46" y="${top + 10}" width="4" height="${80 - top}" rx="2" fill="#fff" opacity=".35"/>
        ${label(a, 40, a.tall ? 58 : 64, 40, 28, light ? a.accent : '#ffffff')}`;
    },
    can(a, g) {
      return `<rect x="33" y="30" width="54" height="70" fill="url(#${g})" stroke="${shade(a.body, 0.35)}"/>
        <ellipse cx="60" cy="100" rx="27" ry="7" fill="${shade(a.body, 0.2)}"/>
        <ellipse cx="60" cy="30" rx="27" ry="7" fill="#d9dde3" stroke="#9aa1ab"/>
        <ellipse cx="60" cy="30" rx="21" ry="4.5" fill="none" stroke="#9aa1ab"/>
        ${label(a, 33, 50, 54, 32, a.accent === '#ffffff' ? '#ffffff' : a.accent)}`;
    },
    tin(a, g) {
      return `<rect x="24" y="54" width="72" height="30" fill="url(#${g})" stroke="${shade(a.body, 0.35)}"/>
        <ellipse cx="60" cy="84" rx="36" ry="10" fill="${shade(a.body, 0.25)}"/>
        <ellipse cx="60" cy="54" rx="36" ry="10" fill="#d4d8de" stroke="#9aa1ab"/>
        <ellipse cx="72" cy="52" rx="8" ry="3" fill="none" stroke="#8a9099" stroke-width="2"/>
        <text x="60" y="74" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${ui.esc(a.label)}</text>`;
    },
    canister(a, g) {
      return `<rect x="34" y="28" width="52" height="76" rx="4" fill="url(#${g})" stroke="${shade(a.body, 0.3)}"/>
        <rect x="32" y="20" width="56" height="12" rx="3" fill="${a.accent}"/>
        ${label(a, 34, 52, 52, 32, '#fff8e6')}`;
    },
    box(a, g) {
      return `<path d="M18 44 L34 30 L104 30 L88 44 Z" fill="${tint(a.body, 0.25)}" stroke="${shade(a.body, 0.3)}"/>
        <path d="M88 44 L104 30 L104 82 L88 96 Z" fill="${shade(a.body, 0.18)}" stroke="${shade(a.body, 0.3)}"/>
        <rect x="18" y="44" width="70" height="52" fill="url(#${g})" stroke="${shade(a.body, 0.3)}"/>
        ${label(a, 24, 54, 58, 32)}`;
    },
    bars(a, g) {
      return `<rect x="16" y="38" width="88" height="54" rx="10" fill="${tint(a.body, 0.4)}" stroke="${shade(a.body, 0.25)}"/>
        ${[0, 1, 2].map((i) => `<rect x="${22 + i * 27}" y="46" width="23" height="38" rx="9" fill="url(#${g})" stroke="${shade(a.body, 0.2)}"/>`).join('')}
        ${label(a, 26, 58, 68, 16)}`;
    },
    rolls(a) {
      const roll = (x, y) => `<rect x="${x}" y="${y}" width="34" height="38" rx="5" fill="#ffffff" stroke="#c5ccd6"/>
        <ellipse cx="${x + 17}" cy="${y + 3}" rx="16" ry="4" fill="#eef1f5" stroke="#c5ccd6"/><ellipse cx="${x + 17}" cy="${y + 3}" rx="5" ry="1.6" fill="#b9c1cc"/>`;
      return `<rect x="20" y="20" width="80" height="86" rx="8" fill="${tint(a.accent, 0.85)}" stroke="${tint(a.accent, 0.4)}"/>
        ${roll(24, 26)}${roll(62, 26)}${roll(24, 64)}${roll(62, 64)}
        ${label(a, 30, 58, 60, 16)}`;
    },
    jar(a, g) {
      return `<rect x="36" y="20" width="48" height="16" rx="3" fill="${a.accent}" stroke="${shade(a.accent, 0.3)}"/>
        <rect x="32" y="34" width="56" height="70" rx="9" fill="url(#${g})" stroke="${shade(a.body, 0.4)}"/>
        <rect x="38" y="40" width="4" height="56" rx="2" fill="#fff" opacity=".25"/>
        ${label(a, 32, 54, 56, 32, '#f3e2cc')}`;
    },
  };

  /** Precio por kg / L / unidad (como en los catálogos de supermercado). */
  ui.unitPrice = function (p) {
    if (!p.size) return '';
    const per = p.price / p.size;
    return `${ui.money(per)} x ${p.unit === 'und' ? 'unidad' : p.unit}`;
  };

  /** Foto real del producto (si está registrada) o su ilustración SVG. */
  ui.productArt = function (p, { cls = '' } = {}) {
    if (p.photo) return `<img class="art art-photo ${cls}" src="${ui.esc(p.photo)}" alt="${ui.esc(`${p.brand || ''} ${p.name}`)}" loading="lazy">`;
    const a = p.art || { shape: 'box', body: '#cccccc', accent: '#b0123b', label: p.name, size: '' };
    const g = `va-${p.id}`;
    return `<svg class="art ${cls}" viewBox="0 0 120 120" role="img" aria-label="${ui.esc(p.name)}">
      <defs><linearGradient id="${g}" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="${shade(a.body, 0.1)}"/><stop offset=".45" stop-color="${tint(a.body, 0.18)}"/><stop offset="1" stop-color="${shade(a.body, 0.16)}"/>
      </linearGradient></defs>
      <ellipse cx="60" cy="110" rx="38" ry="4.5" fill="#000" opacity=".1"/>
      ${(drawers[a.shape] || drawers.box)(a, g)}</svg>`;
  };

  /** Precio estilo tienda: S/ 24 con céntimos en superíndice. */
  ui.price = function (v, { size = '' } = {}) {
    const [int, dec] = Number(v || 0).toFixed(2).split('.');
    return `<span class="price ${size}" aria-label="${ui.money(v)}"><span class="price-cur">S/</span><span class="price-int">${ui.num(Number(int))}</span><span class="price-dec">${dec}</span></span>`;
  };

  /** "Más de 500 comprados el mes pasado" (a partir de las ventas reales del histórico). */
  ui.boughtLabel = function (units) {
    const steps = [1000, 500, 400, 300, 200, 100, 50];
    const t = steps.find((s) => units >= s);
    return t ? `Más de ${ui.num(t)} comprados el mes pasado` : '';
  };

  ui.deliveryText = function (date) {
    const d = new Date(date);
    const today = new Date();
    const diff = Math.round((new Date(d.toDateString()) - new Date(today.toDateString())) / 86400000);
    const day = d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
    return diff === 1 ? `mañana, ${day}` : diff === 2 ? `pasado mañana, ${day}` : day;
  };

  VIL.ui = ui;
})();
