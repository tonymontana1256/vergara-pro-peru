/* Predicción de demanda a 30 días con regresión lineal (gradiente descendente).
 * - Serie: ventas semanales de los últimos 12 meses.
 * - Limpieza: los picos atípicos se recortan (Q3 + 1.5·IQR) antes de entrenar.
 * - Retroalimentación: cada venta confirmada se suma a la semana en curso y el modelo se reentrena.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  const DAYS = 30;
  let cache = {};

  function quantile(sorted, q) {
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  const forecast = {
    /** Unidades vendidas en la sesión (pedidos registrados en la plataforma) por producto. */
    sessionUnits(productId) {
      return VIL.store.state.orders.reduce(
        (s, o) => s + o.items.filter((it) => it.productId === productId).reduce((t, it) => t + it.qty, 0),
        0
      );
    },

    /** Serie semanal: histórico + ventas nuevas acumuladas en la última semana. */
    series(productId) {
      const raw = VIL.store.history.weekly[productId].slice();
      raw[raw.length - 1] += this.sessionUnits(productId);
      return raw;
    },

    clean(series) {
      const sorted = series.slice().sort((a, b) => a - b);
      const q1 = quantile(sorted, 0.25);
      const q3 = quantile(sorted, 0.75);
      const cap = q3 + 1.5 * (q3 - q1);
      return { values: series.map((v) => Math.min(v, cap)), cap, clipped: series.filter((v) => v > cap).length };
    },

    model(productId) {
      const raw = this.series(productId);
      const key = raw.join(',');
      if (cache[productId] && cache[productId].key === key) return cache[productId];

      const t0 = VIL.ml.now();
      const { values, clipped } = this.clean(raw);
      const xs = values.map((_, i) => i);
      const reg = new VIL.ml.LinearRegression({ learningRate: 0.05, epochs: 800 }).fit(xs, values);
      const n = values.length;
      const weeks = DAYS / 7;
      const next = [];
      let demand = 0;
      for (let k = 1; k <= Math.ceil(weeks); k++) {
        const y = Math.max(0, reg.predict(n - 1 + k));
        next.push(y);
        demand += y * Math.min(1, weeks - (k - 1));
      }
      const result = {
        key,
        productId,
        reg,
        raw,
        values,
        clipped,
        r2: reg.r2(xs, values),
        slope: reg.slope,
        next,
        demand30: Math.round(demand),
        daily: demand / DAYS,
        ms: VIL.ml.now() - t0,
        epochs: reg.epochs,
        loss: reg.finalLoss,
      };
      cache[productId] = result;
      return result;
    },

    demand30(productId) {
      return this.model(productId).demand30;
    },

    /** Días de cobertura del stock actual según la demanda proyectada. */
    coverageDays(productId) {
      const m = this.model(productId);
      const stock = VIL.store.state.stock[productId];
      return m.daily > 0 ? stock / m.daily : Infinity;
    },

    invalidate(productId) {
      if (productId) delete cache[productId];
      else cache = {};
    },
  };

  services.forecast = forecast;
})();
