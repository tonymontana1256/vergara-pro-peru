/* Árbol de decisión (CART, índice de Gini) para clasificar el riesgo de un pedido.
 * Se eligió por su interpretabilidad: rules() devuelve reglas de negocio legibles.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  function gini(counts, n) {
    if (n === 0) return 0;
    let s = 1;
    for (const c of counts.values()) s -= (c / n) ** 2;
    return s;
  }

  function countLabels(y, idx) {
    const m = new Map();
    for (const i of idx) m.set(y[i], (m.get(y[i]) || 0) + 1);
    return m;
  }

  function majority(counts) {
    let best = null;
    let bestN = -1;
    for (const [k, v] of counts) {
      if (v > bestN) {
        best = k;
        bestN = v;
      }
    }
    return best;
  }

  class DecisionTree {
    constructor({ maxDepth = 4, minSamplesSplit = 10, minSamplesLeaf = 4 } = {}) {
      this.maxDepth = maxDepth;
      this.minSamplesSplit = minSamplesSplit;
      this.minSamplesLeaf = minSamplesLeaf;
      this.root = null;
    }

    fit(X, y) {
      this.nFeatures = X[0].length;
      this.root = this._build(X, y, X.map((_, i) => i), 0);
      return this;
    }

    _leaf(counts, n) {
      return { leaf: true, prediction: majority(counts), counts: Object.fromEntries(counts), n };
    }

    _build(X, y, idx, depth) {
      const counts = countLabels(y, idx);
      const n = idx.length;
      if (counts.size === 1 || depth >= this.maxDepth || n < this.minSamplesSplit) return this._leaf(counts, n);

      const parentGini = gini(counts, n);
      let best = null;
      for (let f = 0; f < this.nFeatures; f++) {
        const sorted = idx.slice().sort((a, b) => X[a][f] - X[b][f]);
        const left = new Map();
        const right = new Map(counts);
        for (let p = 0; p < n - 1; p++) {
          const lab = y[sorted[p]];
          left.set(lab, (left.get(lab) || 0) + 1);
          right.set(lab, right.get(lab) - 1);
          if (right.get(lab) === 0) right.delete(lab);
          const nl = p + 1;
          const nr = n - nl;
          const v = X[sorted[p]][f];
          const vNext = X[sorted[p + 1]][f];
          if (v === vNext || nl < this.minSamplesLeaf || nr < this.minSamplesLeaf) continue;
          const w = (nl / n) * gini(left, nl) + (nr / n) * gini(right, nr);
          const gain = parentGini - w;
          if (!best || gain > best.gain + 1e-12) best = { feature: f, threshold: (v + vNext) / 2, gain };
        }
      }
      if (!best || best.gain <= 1e-9) return this._leaf(counts, n);

      const li = idx.filter((i) => X[i][best.feature] <= best.threshold);
      const ri = idx.filter((i) => X[i][best.feature] > best.threshold);
      return {
        leaf: false,
        feature: best.feature,
        threshold: best.threshold,
        gain: best.gain,
        n,
        counts: Object.fromEntries(counts),
        left: this._build(X, y, li, depth + 1),
        right: this._build(X, y, ri, depth + 1),
      };
    }

    predictOne(x) {
      let node = this.root;
      while (!node.leaf) node = x[node.feature] <= node.threshold ? node.left : node.right;
      return node.prediction;
    }

    predict(X) {
      return X.map((x) => this.predictOne(x));
    }

    depth(node = this.root) {
      if (!node || node.leaf) return 0;
      return 1 + Math.max(this.depth(node.left), this.depth(node.right));
    }

    /** Reglas SI–ENTONCES de cada hoja, ordenadas por cantidad de casos. */
    rules(featureNames, format = (f, v) => v.toFixed(1)) {
      const out = [];
      const walk = (node, conds) => {
        if (node.leaf) {
          const top = node.counts[node.prediction] || 0;
          out.push({ conditions: conds, prediction: node.prediction, n: node.n, purity: node.n ? top / node.n : 0 });
          return;
        }
        const name = featureNames[node.feature];
        const thr = format(node.feature, node.threshold);
        walk(node.left, conds.concat(`${name} ≤ ${thr}`));
        walk(node.right, conds.concat(`${name} > ${thr}`));
      };
      walk(this.root, []);
      return out.sort((a, b) => b.n - a.n);
    }
  }

  ml.DecisionTree = DecisionTree;
})();
