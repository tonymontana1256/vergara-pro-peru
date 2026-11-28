/* K-Means (aprendizaje no supervisado) con inicialización k-means++
 * y coeficiente de silueta para medir la calidad de la agrupación.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  function sqDist(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
    return s;
  }

  function initPlusPlus(X, k, rng) {
    const centroids = [X[Math.floor(rng() * X.length)].slice()];
    while (centroids.length < k) {
      const d = X.map((x) => Math.min(...centroids.map((c) => sqDist(x, c))));
      const total = d.reduce((s, v) => s + v, 0);
      let r = rng() * total;
      let pick = X.length - 1;
      for (let i = 0; i < X.length; i++) {
        r -= d[i];
        if (r <= 0) {
          pick = i;
          break;
        }
      }
      centroids.push(X[pick].slice());
    }
    return centroids;
  }

  function runOnce(X, k, rng, maxIter) {
    let centroids = initPlusPlus(X, k, rng);
    let labels = new Array(X.length).fill(-1);
    let iterations = 0;
    for (; iterations < maxIter; iterations++) {
      let changed = false;
      for (let i = 0; i < X.length; i++) {
        let best = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const d = sqDist(X[i], centroids[c]);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (labels[i] !== best) {
          labels[i] = best;
          changed = true;
        }
      }
      const sums = centroids.map((c) => c.map(() => 0));
      const counts = new Array(k).fill(0);
      X.forEach((x, i) => {
        counts[labels[i]]++;
        x.forEach((v, j) => (sums[labels[i]][j] += v));
      });
      centroids = centroids.map((c, ci) => (counts[ci] ? sums[ci].map((s) => s / counts[ci]) : c));
      if (!changed) break;
    }
    const inertia = X.reduce((s, x, i) => s + sqDist(x, centroids[labels[i]]), 0);
    return { labels, centroids, inertia, iterations: iterations + 1 };
  }

  /** Ejecuta K-Means nInit veces y devuelve la solución de menor inercia. */
  ml.kmeans = function (X, k, { seed = 42, maxIter = 100, nInit = 8 } = {}) {
    if (X.length < k) throw new Error('Hay menos puntos que clústeres');
    const rng = ml.mulberry32(seed);
    let best = null;
    for (let t = 0; t < nInit; t++) {
      const res = runOnce(X, k, rng, maxIter);
      if (!best || res.inertia < best.inertia) best = res;
    }
    return best;
  };

  /** Coeficiente de silueta medio (−1 a 1; cercano a 1 = grupos bien separados). */
  ml.silhouette = function (X, labels) {
    const clusters = [...new Set(labels)];
    if (clusters.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < X.length; i++) {
      const own = labels[i];
      const sameCount = labels.filter((l) => l === own).length;
      if (sameCount <= 1) continue; // s(i) = 0 por convención
      let a = 0;
      const others = {};
      for (let j = 0; j < X.length; j++) {
        if (i === j) continue;
        const d = Math.sqrt(sqDist(X[i], X[j]));
        if (labels[j] === own) a += d;
        else {
          others[labels[j]] = others[labels[j]] || { sum: 0, n: 0 };
          others[labels[j]].sum += d;
          others[labels[j]].n++;
        }
      }
      a /= sameCount - 1;
      const b = Math.min(...Object.values(others).map((o) => o.sum / o.n));
      total += (b - a) / Math.max(a, b);
    }
    return total / X.length;
  };
})();
