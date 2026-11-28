/* K-Vecinos más Cercanos (KNN): voto mayoritario de los k ejemplos más parecidos. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  class KNN {
    constructor({ k = 5 } = {}) {
      this.k = k;
    }

    fit(X, y) {
      this.X = X;
      this.y = y;
      return this;
    }

    predictOne(x) {
      const nearest = this.X.map((row, i) => ({ d: ml.euclidean(row, x), label: this.y[i] }))
        .sort((a, b) => a.d - b.d)
        .slice(0, this.k);
      const votes = new Map();
      for (const n of nearest) votes.set(n.label, (votes.get(n.label) || 0) + 1);
      let best = nearest[0].label;
      let bestV = 0;
      for (const n of nearest) {
        // ante empate gana la etiqueta del vecino más cercano (orden de recorrido)
        const v = votes.get(n.label);
        if (v > bestV) {
          bestV = v;
          best = n.label;
        }
      }
      return best;
    }

    predict(X) {
      return X.map((x) => this.predictOne(x));
    }
  }

  ml.KNN = KNN;
})();
