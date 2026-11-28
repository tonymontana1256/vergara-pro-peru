/* DBSCAN: agrupamiento por densidad.
 * Los puntos que no pertenecen a ninguna zona densa se marcan como ruido (−1):
 * en el negocio, son pedidos con montos o cantidades atípicas.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  ml.dbscan = function (X, eps, minPts) {
    const n = X.length;
    const UNVISITED = undefined;
    const NOISE = -1;
    const labels = new Array(n).fill(UNVISITED);
    const neighbors = (i) => {
      const out = [];
      for (let j = 0; j < n; j++) if (ml.euclidean(X[i], X[j]) <= eps) out.push(j);
      return out;
    };

    let cluster = 0;
    for (let i = 0; i < n; i++) {
      if (labels[i] !== UNVISITED) continue;
      const nb = neighbors(i);
      if (nb.length < minPts) {
        labels[i] = NOISE;
        continue;
      }
      labels[i] = cluster;
      const queue = nb.filter((j) => j !== i);
      while (queue.length) {
        const j = queue.shift();
        if (labels[j] === NOISE) labels[j] = cluster; // punto frontera
        if (labels[j] !== UNVISITED) continue;
        labels[j] = cluster;
        const nb2 = neighbors(j);
        if (nb2.length >= minPts) queue.push(...nb2);
      }
      cluster++;
    }
    const noise = [];
    labels.forEach((l, i) => l === NOISE && noise.push(i));
    return { labels, clusters: cluster, noise };
  };
})();
