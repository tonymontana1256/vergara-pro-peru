/* Ejecutor de pruebas compartido (navegador y Node).
 * Antes de cada prueba se restaura el estado de demostración, sin tocar los datos guardados del usuario.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});

  VIL.runTests = function () {
    const store = VIL.store;
    store.save = function () {}; // las pruebas nunca escriben en el almacenamiento del navegador
    if (!store.history) store.history = VIL.data.buildHistory(Date.now());
    store._index();
    const results = [];
    for (const t of VIL.tests) {
      store.state = store.seed(Date.now());
      VIL.services.forecast.invalidate();
      VIL.services.analytics.invalidate();
      const t0 = VIL.ml.now();
      try {
        t.fn();
        results.push({ ...t, ok: true, ms: VIL.ml.now() - t0 });
      } catch (err) {
        results.push({ ...t, ok: false, error: err.message, ms: VIL.ml.now() - t0 });
      }
    }
    return results;
  };
})();
