/* Regresión lineal con gradiente descendente (predicción de demanda).
 * Se entrena sobre datos estandarizados para converger rápido y estable,
 * y luego se devuelven la pendiente y el intercepto en unidades reales.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  class LinearRegression {
    constructor({ learningRate = 0.05, epochs = 800 } = {}) {
      this.learningRate = learningRate;
      this.epochs = epochs;
      this.slope = 0;
      this.intercept = 0;
      this.lossHistory = [];
    }

    fit(xs, ys) {
      const n = xs.length;
      if (n === 0) throw new Error('No hay datos para entrenar');
      const mx = ml.mean(xs);
      const my = ml.mean(ys);
      const sx = ml.std(xs) || 1;
      const sy = ml.std(ys) || 1;
      const u = xs.map((x) => (x - mx) / sx);
      const v = ys.map((y) => (y - my) / sy);

      let w = 0;
      let b = 0;
      this.lossHistory = [];
      for (let epoch = 0; epoch < this.epochs; epoch++) {
        let gw = 0;
        let gb = 0;
        let loss = 0;
        for (let i = 0; i < n; i++) {
          const err = w * u[i] + b - v[i];
          gw += err * u[i];
          gb += err;
          loss += err * err;
        }
        w -= this.learningRate * (2 / n) * gw;
        b -= this.learningRate * (2 / n) * gb;
        if (epoch % 50 === 0 || epoch === this.epochs - 1) this.lossHistory.push(loss / n);
      }

      this.slope = (w * sy) / sx;
      this.intercept = my + sy * b - this.slope * mx;
      this.finalLoss = this.lossHistory[this.lossHistory.length - 1];
      return this;
    }

    predict(x) {
      return this.slope * x + this.intercept;
    }

    predictMany(xs) {
      return xs.map((x) => this.predict(x));
    }

    /** Coeficiente de determinación R². */
    r2(xs, ys) {
      const my = ml.mean(ys);
      let ssRes = 0;
      let ssTot = 0;
      for (let i = 0; i < xs.length; i++) {
        const e = ys[i] - this.predict(xs[i]);
        ssRes += e * e;
        ssTot += (ys[i] - my) * (ys[i] - my);
      }
      return ssTot === 0 ? 1 : 1 - ssRes / ssTot;
    }
  }

  /** Solución cerrada de mínimos cuadrados (se usa en las pruebas para verificar el gradiente). */
  ml.olsClosedForm = function (xs, ys) {
    const mx = ml.mean(xs);
    const my = ml.mean(ys);
    let num = 0;
    let den = 0;
    for (let i = 0; i < xs.length; i++) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) * (xs[i] - mx);
    }
    const slope = den === 0 ? 0 : num / den;
    return { slope, intercept: my - slope * mx };
  };

  ml.LinearRegression = LinearRegression;
})();
