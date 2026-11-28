/* Máquina de Vectores de Soporte lineal (pérdida bisagra + regularización L2),
 * entrenada con descenso de gradiente estocástico. Clasificación binaria (+1 / −1).
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  class LinearSVM {
    constructor({ lambda = 0.001, epochs = 40, learningRate = 0.05, seed = 7 } = {}) {
      this.lambda = lambda;
      this.epochs = epochs;
      this.learningRate = learningRate;
      this.seed = seed;
    }

    fit(X, y) {
      const d = X[0].length;
      const rng = ml.mulberry32(this.seed);
      this.w = new Array(d).fill(0);
      this.b = 0;
      let t = 0;
      for (let epoch = 0; epoch < this.epochs; epoch++) {
        for (const i of ml.shuffledIndices(X.length, rng)) {
          t++;
          const lr = this.learningRate / (1 + 0.001 * t);
          const margin = y[i] * this.decision(X[i]);
          for (let j = 0; j < d; j++) {
            const grad = this.lambda * this.w[j] - (margin < 1 ? y[i] * X[i][j] : 0);
            this.w[j] -= lr * grad;
          }
          if (margin < 1) this.b += lr * y[i];
        }
      }
      return this;
    }

    decision(x) {
      let s = this.b;
      for (let j = 0; j < x.length; j++) s += this.w[j] * x[j];
      return s;
    }

    predict(X) {
      return X.map((x) => (this.decision(x) >= 0 ? 1 : -1));
    }
  }

  ml.LinearSVM = LinearSVM;
})();
