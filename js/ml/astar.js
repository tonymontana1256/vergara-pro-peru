/* Optimización de rutas de reparto.
 *  - Distancia geográfica con la fórmula de Haversine.
 *  - Línea base: vecino más cercano.
 *  - A*: búsqueda exacta sobre (parada actual, paradas visitadas) con heurística
 *    admisible y consistente = peso del árbol de expansión mínima (MST) de lo que falta recorrer.
 *  - Para rutas grandes (> maxExact paradas) se usa vecino más cercano + mejora 2-opt.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const ml = (VIL.ml = VIL.ml || {});

  const R = 6371; // radio medio de la Tierra en km

  ml.haversine = function (a, b) {
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h =
      Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  function distanceMatrix(points) {
    return points.map((p) => points.map((q) => ml.haversine(p, q)));
  }

  /** Distancia total de una ruta. order contiene índices de stops (0..n-1). */
  ml.routeDistance = function (depot, stops, order, closed = true) {
    if (!order.length) return 0;
    let d = ml.haversine(depot, stops[order[0]]);
    for (let i = 1; i < order.length; i++) d += ml.haversine(stops[order[i - 1]], stops[order[i]]);
    if (closed) d += ml.haversine(stops[order[order.length - 1]], depot);
    return d;
  };

  /** Tramos (km) de cada parada desde la anterior. */
  ml.routeLegs = function (depot, stops, order) {
    let prev = depot;
    return order.map((i) => {
      const d = ml.haversine(prev, stops[i]);
      prev = stops[i];
      return d;
    });
  };

  ml.nearestNeighborRoute = function (depot, stops, { closed = true } = {}) {
    const left = new Set(stops.map((_, i) => i));
    const order = [];
    let cur = depot;
    while (left.size) {
      let best = -1;
      let bestD = Infinity;
      for (const i of left) {
        const d = ml.haversine(cur, stops[i]);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      order.push(best);
      left.delete(best);
      cur = stops[best];
    }
    return { order, distance: ml.routeDistance(depot, stops, order, closed) };
  };

  ml.twoOpt = function (depot, stops, order, closed = true) {
    let best = order.slice();
    let bestD = ml.routeDistance(depot, stops, best, closed);
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < best.length - 1; i++) {
        for (let k = i + 1; k < best.length; k++) {
          const cand = best.slice(0, i).concat(best.slice(i, k + 1).reverse(), best.slice(k + 1));
          const d = ml.routeDistance(depot, stops, cand, closed);
          if (d + 1e-9 < bestD) {
            best = cand;
            bestD = d;
            improved = true;
          }
        }
      }
    }
    return { order: best, distance: bestD };
  };

  class MinHeap {
    constructor() {
      this.items = [];
    }
    get size() {
      return this.items.length;
    }
    push(node) {
      const a = this.items;
      a.push(node);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    }
    pop() {
      const a = this.items;
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < a.length && a[l].f < a[m].f) m = l;
          if (r < a.length && a[r].f < a[m].f) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          i = m;
        }
      }
      return top;
    }
  }
  ml.MinHeap = MinHeap;

  /** Peso del árbol de expansión mínima (Prim) sobre un subconjunto de nodos. */
  function mstWeight(nodes, D) {
    if (nodes.length < 2) return 0;
    const inTree = new Array(nodes.length).fill(false);
    const best = new Array(nodes.length).fill(Infinity);
    best[0] = 0;
    let total = 0;
    for (let it = 0; it < nodes.length; it++) {
      let u = -1;
      for (let i = 0; i < nodes.length; i++) if (!inTree[i] && (u === -1 || best[i] < best[u])) u = i;
      inTree[u] = true;
      total += best[u];
      for (let v = 0; v < nodes.length; v++) {
        if (!inTree[v]) {
          const d = D[nodes[u]][nodes[v]];
          if (d < best[v]) best[v] = d;
        }
      }
    }
    return total;
  }

  /**
   * A* exacto para la ruta de reparto.
   * Estado = (nodo actual, máscara de paradas visitadas). Nodo 0 = almacén.
   */
  ml.aStarRoute = function (depot, stops, { closed = true, maxExact = 12 } = {}) {
    const t0 = ml.now();
    const n = stops.length;
    if (n === 0) return { order: [], distance: 0, expanded: 0, exact: true, method: 'A*', ms: 0 };
    if (n > maxExact) {
      const nn = ml.nearestNeighborRoute(depot, stops, { closed });
      const opt = ml.twoOpt(depot, stops, nn.order, closed);
      return { ...opt, expanded: 0, exact: false, method: 'Vecino más cercano + 2-opt', ms: ml.now() - t0 };
    }

    const D = distanceMatrix([depot, ...stops]);
    const full = (1 << n) - 1;
    const hCache = new Map();

    const heuristic = (cur, mask) => {
      const key = mask * (n + 1) + cur;
      if (hCache.has(key)) return hCache.get(key);
      const nodes = [cur];
      for (let i = 0; i < n; i++) if (!(mask & (1 << i))) nodes.push(i + 1);
      if (closed && cur !== 0) nodes.push(0);
      const h = mstWeight(nodes, D);
      hCache.set(key, h);
      return h;
    };

    const open = new MinHeap();
    const bestG = new Map();
    open.push({ cur: 0, mask: 0, g: 0, f: heuristic(0, 0), parent: null, goal: false });
    bestG.set(0, 0);
    let expanded = 0;

    while (open.size) {
      const node = open.pop();
      if (node.goal) {
        const order = [];
        for (let p = node.parent; p && p.cur !== 0; p = p.parent) order.unshift(p.cur - 1);
        return { order, distance: node.g, expanded, exact: true, method: 'A*', ms: ml.now() - t0 };
      }
      const key = node.mask * (n + 1) + node.cur;
      if (node.g > (bestG.get(key) ?? Infinity) + 1e-12) continue;
      expanded++;

      if (node.mask === full) {
        const g = node.g + (closed ? D[node.cur][0] : 0);
        open.push({ cur: 0, mask: full, g, f: g, parent: node, goal: true });
        continue;
      }
      for (let j = 0; j < n; j++) {
        if (node.mask & (1 << j)) continue;
        const next = j + 1;
        const mask = node.mask | (1 << j);
        const g = node.g + D[node.cur][next];
        const k = mask * (n + 1) + next;
        if (g + 1e-12 < (bestG.get(k) ?? Infinity)) {
          bestG.set(k, g);
          open.push({ cur: next, mask, g, f: g + heuristic(next, mask), parent: node, goal: false });
        }
      }
    }
    return { order: [], distance: 0, expanded, exact: false, method: 'A*', ms: ml.now() - t0 };
  };

  /** Búsqueda exhaustiva (solo para validar A* en las pruebas, n pequeño). */
  ml.bruteForceRoute = function (depot, stops, closed = true) {
    const idx = stops.map((_, i) => i);
    let best = { order: [], distance: Infinity };
    const permute = (arr, k) => {
      if (k === arr.length) {
        const d = ml.routeDistance(depot, stops, arr, closed);
        if (d < best.distance) best = { order: arr.slice(), distance: d };
        return;
      }
      for (let i = k; i < arr.length; i++) {
        [arr[k], arr[i]] = [arr[i], arr[k]];
        permute(arr, k + 1);
        [arr[k], arr[i]] = [arr[i], arr[k]];
      }
    };
    permute(idx, 0);
    return best;
  };
})();
