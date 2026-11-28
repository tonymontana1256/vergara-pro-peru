/* Rastreo de pedidos con Google Maps.
 * - Posición del repartidor: GPS real del celular (si comparte su ubicación) o, si no, la última parada atendida.
 * - Mapas incrustados de Google Maps (sin clave de API) y enlaces oficiales para abrir la navegación.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  const SPEED_KMH = 22; // velocidad promedio urbana en Lima Norte
  const STOP_MIN = 8; // minutos promedio por parada
  const GPS_FRESH_MS = 10 * 60 * 1000;
  let watchId = null;

  const ll = (p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

  const gmaps = {
    embedPlace(p, zoom = 15) {
      return `https://maps.google.com/maps?q=${ll(p)}&z=${zoom}&hl=es&output=embed`;
    },
    embedDirections(from, to) {
      return `https://maps.google.com/maps?saddr=${ll(from)}&daddr=${ll(to)}&hl=es&output=embed`;
    },
    /** Enlace oficial (Maps URLs) para abrir la ruta en la app de Google Maps. */
    openDirections(origin, destination, waypoints = []) {
      const params = new URLSearchParams({ api: '1', origin: ll(origin), destination: ll(destination), travelmode: 'driving' });
      if (waypoints.length) params.set('waypoints', waypoints.slice(0, 9).map(ll).join('|'));
      return `https://www.google.com/maps/dir/?${params.toString()}`;
    },
    openPlace(p) {
      return `https://www.google.com/maps/search/?api=1&query=${ll(p)}`;
    },
  };

  const tracking = {
    gmaps,

    /** Posición actual del repartidor. */
    truck(now = Date.now()) {
      const gps = VIL.store.state.gps;
      if (gps && now - gps.at < GPS_FRESH_MS) return { lat: gps.lat, lng: gps.lng, source: 'gps', at: gps.at, accuracy: gps.accuracy, label: 'GPS del repartidor en vivo' };
      const last = VIL.store.state.orders
        .filter((o) => o.status === 'entregado' && o.deliveredAt && now - o.deliveredAt < 12 * 3600000)
        .sort((a, b) => b.deliveredAt - a.deliveredAt)[0];
      if (last) {
        const c = VIL.store.customer(last.customerId);
        return { lat: c.lat, lng: c.lng, source: 'ruta', at: last.deliveredAt, label: `Última entrega: ${c.name}` };
      }
      const w = VIL.data.warehouse;
      return { lat: w.lat, lng: w.lng, source: 'almacen', at: now, label: 'Saliendo del almacén de Puente Piedra' };
    },

    /** Información de rastreo de un pedido. */
    order(order, now = Date.now()) {
      const store = VIL.store;
      const c = store.customer(order.customerId);
      const dest = { lat: c.lat, lng: c.lng };
      const wh = VIL.data.warehouse;
      if (order.status === 'entregado') {
        return { stage: 'entregado', dest, customer: c, embed: gmaps.embedPlace(dest, 16), open: gmaps.openPlace(dest) };
      }
      if (order.status === 'pendiente') {
        const eta = services.catalog.deliveryDate(order.createdAt);
        return { stage: 'pendiente', dest, customer: c, eta, embed: gmaps.embedDirections(wh, dest), open: gmaps.openDirections(wh, dest) };
      }
      const plan = services.routes.plan();
      const idx = plan.stops.findIndex((s) => s.orderId === order.id);
      const truck = this.truck(now);
      const before = idx > 0 ? plan.stops.slice(0, idx) : [];
      const kmToGo = before.reduce((s, x) => s + x.legKm, 0) + (idx >= 0 ? plan.stops[idx].legKm : VIL.ml.haversine(truck, dest));
      const minutes = (kmToGo / SPEED_KMH) * 60 + before.length * STOP_MIN;
      return {
        stage: 'ruta',
        dest,
        customer: c,
        truck,
        seq: idx + 1,
        totalStops: plan.stops.length,
        stopsBefore: before.length,
        kmToGo,
        minutes,
        eta: now + minutes * 60000,
        embed: gmaps.embedDirections(truck, dest),
        open: gmaps.openDirections(truck, dest),
      };
    },

    /* ---------- GPS del repartidor ---------- */
    isSharing() {
      return watchId !== null;
    },

    startGps(onUpdate, onError) {
      if (!globalThis.navigator || !navigator.geolocation) {
        onError && onError('Este dispositivo no permite obtener la ubicación.');
        return false;
      }
      let lastSave = 0;
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          VIL.store.state.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy), at: Date.now() };
          if (Date.now() - lastSave > 8000) {
            lastSave = Date.now();
            VIL.store.save();
          }
          onUpdate && onUpdate(VIL.store.state.gps);
        },
        (err) => {
          this.stopGps();
          onError && onError(err.code === 1 ? 'Permiso de ubicación denegado. Actívelo en el navegador para compartir el GPS.' : 'No se pudo obtener la ubicación.');
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
      );
      return true;
    },

    stopGps() {
      if (watchId !== null && globalThis.navigator && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    },
  };

  services.tracking = tracking;
})();
