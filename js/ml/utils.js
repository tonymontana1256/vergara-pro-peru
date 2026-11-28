/* Capa de Machine Learning · utilidades compartidas
 * Generador aleatorio con semilla, estandarización, métricas y validación cruzada.
 * Todo está escrito desde cero en JavaScript (sin librerías).
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  /** PRNG determinista (mulberry32): mismos datos en cada ejecución. */
  ml.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  ml.mean = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);

  ml.std = function (arr) {
    if (arr.length < 2) return 0;
    const m = ml.mean(arr);
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) * (v - m), 0) / arr.length);
  };

  ml.euclidean = function (a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += d * d;
    }
    return Math.sqrt(s);
  };

  /** Estandarización z-score por columna (media 0, desviación 1). */
  ml.Standardizer = class Standardizer {
    fit(X) {
      const cols = X[0].length;
      this.mean = [];
      this.std = [];
      for (let j = 0; j < cols; j++) {
        const col = X.map((r) => r[j]);
        this.mean.push(ml.mean(col));
        this.std.push(ml.std(col) || 1);
      }
      return this;
    }
    transformRow(r) {
      return r.map((v, j) => (v - this.mean[j]) / this.std[j]);
    }
    transform(X) {
      return X.map((r) => this.transformRow(r));
    }
  };

  /** Envuelve un modelo para que estandarice con los datos de entrenamiento (sin fuga de datos). */
  ml.withScaling = function (model) {
    const scaler = new ml.Standardizer();
    return {
      model,
      fit(X, y) {
        scaler.fit(X);
        model.fit(scaler.transform(X), y);
        return this;
      },
      predict(X) {
        return model.predict(scaler.transform(X));
      },
    };
  };

  ml.accuracy = function (yTrue, yPred) {
    if (!yTrue.length) return 0;
    let ok = 0;
    for (let i = 0; i < yTrue.length; i++) if (yTrue[i] === yPred[i]) ok++;
    return ok / yTrue.length;
  };

  /** Matriz de confusión: filas = clase real, columnas = clase predicha. */
  ml.confusionMatrix = function (yTrue, yPred, classes) {
    const idx = new Map(classes.map((c, i) => [c, i]));
    const m = classes.map(() => classes.map(() => 0));
    for (let i = 0; i < yTrue.length; i++) {
      const a = idx.get(yTrue[i]);
      const p = idx.get(yPred[i]);
      if (a !== undefined && p !== undefined) m[a][p]++;
    }
    return m;
  };

  ml.shuffledIndices = function (n, rng) {
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  };

  /** Particiones para validación cruzada k-fold. */
  ml.kFold = function (n, k, seed = 1) {
    const idx = ml.shuffledIndices(n, ml.mulberry32(seed));
    const folds = [];
    for (let f = 0; f < k; f++) {
      const test = idx.filter((_, i) => i % k === f);
      const testSet = new Set(test);
      folds.push({ test, train: idx.filter((i) => !testSet.has(i)) });
    }
    return folds;
  };

  /**
   * Validación cruzada k-fold.
   * makeModel() debe devolver un objeto con fit(X, y) y predict(X).
   */
  ml.crossValidate = function (makeModel, X, y, { k = 5, seed = 1 } = {}) {
    const t0 = ml.now();
    const yTrue = [];
    const yPred = [];
    const foldAccuracies = [];
    for (const fold of ml.kFold(X.length, k, seed)) {
      const model = makeModel();
      model.fit(fold.train.map((i) => X[i]), fold.train.map((i) => y[i]));
      const truth = fold.test.map((i) => y[i]);
      const pred = model.predict(fold.test.map((i) => X[i]));
      foldAccuracies.push(ml.accuracy(truth, pred));
      yTrue.push(...truth);
      yPred.push(...pred);
    }
    return {
      accuracy: ml.accuracy(yTrue, yPred),
      foldAccuracies,
      yTrue,
      yPred,
      ms: ml.now() - t0,
    };
  };

  ml.now = function () {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  };
})();
