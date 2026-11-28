/* Ruta del día: paradas = pedidos listos; se optimiza con A* y se compara con vecino más cercano. */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  let cache = null;

  const routes = {
    stops() {
      const store = VIL.store;
      return store.state.orders
        .filter((o) => o.status === 'listo')
        .sort((a, b) => a.id - b.id)
        .map((o) => {
          const c = store.customer(o.customerId);
          return { orderId: o.id, customer: c, lat: c.lat, lng: c.lng };
        });
    },

    plan() {
      const stops = this.stops();
      const key = stops.map((s) => s.orderId).join(',');
      if (cache && cache.key === key) return cache;
      const ml = VIL.ml;
      const depot = VIL.data.warehouse;
      const nn = ml.nearestNeighborRoute(depot, stops);
      const best = ml.aStarRoute(depot, stops);
      const ordered = best.order.map((i) => stops[i]);
      const legs = ml.routeLegs(depot, stops, best.order);
      const back = ordered.length ? ml.haversine(ordered[ordered.length - 1], depot) : 0;
      cache = {
        key,
        depot,
        stops: ordered.map((s, i) => ({ ...s, seq: i + 1, legKm: legs[i] })),
        returnKm: back,
        distance: best.distance,
        nnDistance: nn.distance,
        nnOrder: nn.order.map((i) => stops[i].orderId),
        saving: nn.distance > 0 ? 1 - best.distance / nn.distance : 0,
        expanded: best.expanded,
        method: best.method,
        ms: best.ms,
        cost: best.distance * VIL.data.params.costPerKm,
      };
      return cache;
    },

    mapsLink(stop) {
      return `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}&travelmode=driving`;
    },
  };

  services.routes = routes;
})();
