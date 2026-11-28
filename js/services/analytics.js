/* Analítica con IA:
 *  - Árbol de decisión: riesgo del pedido (Bajo / Medio / Alto).
 *  - K-Means: segmentación de clientes (VIP, Recurrentes, Ocasionales, En riesgo).
 *  - DBSCAN: pedidos atípicos (posibles fraudes o errores de digitación).
 *  - SVM y KNN: modelos de comparación para validar el árbol.
 * Los modelos se entrenan con el histórico de 12 meses y se guardan en memoria.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  const RISK_CLASSES = ['Bajo', 'Medio', 'Alto'];
  const FEATURES = ['Monto (S/)', 'Unidades', 'Distancia (km)', 'Pedidos previos'];
  const SEGMENTS = {
    VIP: { name: 'VIP', shape: 'diamond', color: 'var(--series-1)', hint: 'Compran seguido y mucho: priorizar atención y crédito.' },
    Recurrentes: { name: 'Recurrentes', shape: 'circle', color: 'var(--series-2)', hint: 'Base estable: ofrecer combos y productos complementarios.' },
    Ocasionales: { name: 'Ocasionales', shape: 'square', color: 'var(--series-3)', hint: 'Compran poco seguido: promociones para aumentar frecuencia.' },
    'En riesgo': { name: 'En riesgo', shape: 'triangle', color: 'var(--series-4)', hint: 'Baja frecuencia y ticket: contactar antes de perderlos.' },
  };
  let cache = {};

  function riskFeatures(o) {
    return [o.amount, o.units, o.distanceKm, o.prevOrders];
  }

  const analytics = {
    RISK_CLASSES,
    FEATURES,
    SEGMENTS,

    invalidate(key) {
      if (key) delete cache[key];
      else cache = {};
    },

    dataset() {
      if (cache.dataset) return cache.dataset;
      const hist = VIL.store.history.orders;
      cache.dataset = { X: hist.map(riskFeatures), y: hist.map((o) => o.risk) };
      return cache.dataset;
    },

    riskModel() {
      if (cache.tree) return cache.tree;
      const { X, y } = this.dataset();
      const t0 = VIL.ml.now();
      const model = new VIL.ml.DecisionTree({ maxDepth: 4, minSamplesSplit: 12, minSamplesLeaf: 5 }).fit(X, y);
      cache.tree = { model, ms: VIL.ml.now() - t0 };
      return cache.tree;
    },

    prevOrders(customerId, beforeTs = Infinity) {
      const store = VIL.store;
      const hist = store.history.orders.filter((o) => o.customerId === customerId).length;
      const session = store.state.orders.filter((o) => o.customerId === customerId && o.createdAt < beforeTs).length;
      return hist + session;
    },

    orderFeatures(order) {
      const store = VIL.store;
      const c = store.customer(order.customerId);
      return {
        amount: order.total,
        units: order.items.reduce((s, it) => s + it.qty, 0),
        distanceKm: VIL.ml.haversine(VIL.data.warehouse, c),
        prevOrders: this.prevOrders(order.customerId, order.createdAt),
      };
    },

    classify(order) {
      return this.riskModel().model.predictOne(riskFeatures(this.orderFeatures(order)));
    },

    rules() {
      const fmt = (f, v) => (f === 0 ? VIL.ui.money(v) : f === 2 ? `${v.toFixed(1)} km` : String(Math.round(v * 10) / 10));
      return this.riskModel().model.rules(FEATURES, fmt);
    },

    /** Validación cruzada: árbol (3 clases) y comparación binaria árbol vs SVM vs KNN. */
    compareModels() {
      if (cache.compare) return cache.compare;
      const ml = VIL.ml;
      const { X, y } = this.dataset();
      const tree3 = ml.crossValidate(() => new ml.DecisionTree({ maxDepth: 4, minSamplesSplit: 12, minSamplesLeaf: 5 }), X, y, { k: 5, seed: 3 });
      tree3.confusion = ml.confusionMatrix(tree3.yTrue, tree3.yPred, RISK_CLASSES);
      // binaria: ¿el pedido requiere revisión? (riesgo medio o alto = +1)
      const yb = y.map((l) => (l === 'Bajo' ? -1 : 1));
      const binary = [
        { name: 'Árbol de decisión', make: () => new ml.DecisionTree({ maxDepth: 4, minSamplesSplit: 12, minSamplesLeaf: 5 }) },
        { name: 'SVM lineal', make: () => ml.withScaling(new ml.LinearSVM()) },
        { name: 'KNN (k = 5)', make: () => ml.withScaling(new ml.KNN({ k: 5 })) },
      ].map((m) => {
        const r = ml.crossValidate(m.make, X, yb, { k: 5, seed: 3 });
        return { name: m.name, accuracy: r.accuracy, foldAccuracies: r.foldAccuracies, ms: r.ms };
      });
      const baseline = Math.max(yb.filter((v) => v === 1).length, yb.filter((v) => v === -1).length) / yb.length;
      cache.compare = { tree3, binary, baseline, n: X.length };
      return cache.compare;
    },

    /** Segmentación de clientes con K-Means sobre frecuencia y ticket promedio (últimos 6 meses). */
    segments() {
      if (cache.segments) return cache.segments;
      const store = VIL.store;
      const ml = VIL.ml;
      const t0 = ml.now();
      const cut = store.history.weekStarts[store.history.weekStarts.length - 26];
      const rows = VIL.data.customers.map((c) => {
        const hist = store.history.orders.filter((o) => o.customerId === c.id && o.at >= cut && !o.injected).map((o) => o.amount);
        const session = store.state.orders.filter((o) => o.customerId === c.id).map((o) => o.total);
        const amounts = hist.concat(session);
        return { customer: c, freq: amounts.length / 6, ticket: amounts.length ? ml.mean(amounts) : 0 };
      });
      const raw = rows.map((r) => [r.freq, r.ticket]);
      const scaler = new ml.Standardizer().fit(raw);
      const Z = scaler.transform(raw);
      const km = ml.kmeans(Z, 4, { seed: 11, nInit: 10 });

      // nombre de cada clúster según su centroide
      const cents = km.centroids.map((c, i) => ({ i, f: c[0], t: c[1], score: c[0] + c[1] }));
      const byScore = cents.slice().sort((a, b) => b.score - a.score);
      const names = {};
      names[byScore[0].i] = 'VIP';
      names[byScore[3].i] = 'En riesgo';
      const mid = [byScore[1], byScore[2]].sort((a, b) => b.f - a.f);
      names[mid[0].i] = 'Recurrentes';
      names[mid[1].i] = 'Ocasionales';

      rows.forEach((r, i) => (r.segment = names[km.labels[i]]));
      const summary = Object.keys(SEGMENTS).map((name) => {
        const members = rows.filter((r) => r.segment === name);
        return {
          ...SEGMENTS[name],
          count: members.length,
          avgFreq: ml.mean(members.map((m) => m.freq)),
          avgTicket: ml.mean(members.map((m) => m.ticket)),
          members,
        };
      });
      cache.segments = {
        rows,
        summary,
        silhouette: ml.silhouette(Z, km.labels),
        iterations: km.iterations,
        inertia: km.inertia,
        ms: ml.now() - t0,
      };
      return cache.segments;
    },

    segmentOf(customerId) {
      const row = this.segments().rows.find((r) => r.customer.id === customerId);
      return row ? row.segment : null;
    },

    /** DBSCAN sobre pedidos recientes (16 semanas + pedidos del día) con monto y unidades. */
    anomalies() {
      if (cache.anomalies) return cache.anomalies;
      const store = VIL.store;
      const ml = VIL.ml;
      const t0 = ml.now();
      const cut = store.history.weekStarts[store.history.weekStarts.length - 16];
      const points = store.history.orders
        .filter((o) => o.at >= cut)
        .map((o) => ({ ref: o.id, customerId: o.customerId, at: o.at, amount: o.amount, units: o.units, session: false }))
        .concat(
          store.state.orders.map((o) => ({
            ref: `#${o.id}`,
            orderId: o.id,
            customerId: o.customerId,
            at: o.createdAt,
            amount: o.total,
            units: o.items.reduce((s, it) => s + it.qty, 0),
            session: true,
          }))
        );
      const raw = points.map((p) => [p.amount, p.units]);
      const Z = new ml.Standardizer().fit(raw).transform(raw);
      const eps = 0.6;
      const minPts = 5;
      const res = ml.dbscan(Z, eps, minPts);
      const medAmount = median(points.map((p) => p.amount));
      const medUnits = median(points.map((p) => p.units));
      const flagged = res.noise
        .map((i) => {
          const p = points[i];
          const ra = p.amount / medAmount;
          const ru = p.units / medUnits;
          const reason = ra >= ru ? `Monto ${ra.toFixed(1)}× la mediana` : `Unidades ${ru.toFixed(1)}× la mediana`;
          return { ...p, reason };
        })
        .sort((a, b) => b.at - a.at);
      points.forEach((p, i) => (p.anomaly = res.labels[i] === -1));
      cache.anomalies = { points, flagged, eps, minPts, clusters: res.clusters, medAmount, medUnits, ms: ml.now() - t0 };
      return cache.anomalies;
    },

    isAnomalous(orderId) {
      return this.anomalies().flagged.some((f) => f.orderId === orderId);
    },
  };

  function median(arr) {
    const s = arr.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  services.analytics = analytics;
})();
