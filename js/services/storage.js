/* Persistencia en el navegador (localStorage) con respaldo en memoria.
 * Si el navegador bloquea el almacenamiento (modo privado, etc.) la app sigue funcionando.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});
  const memory = {};

  function backend() {
    try {
      const ls = globalThis.localStorage;
      if (!ls) return null;
      const probe = '__vil_probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return ls;
    } catch (e) {
      return null;
    }
  }

  services.storage = {
    get(key, fallback = null) {
      try {
        const ls = backend();
        const raw = ls ? ls.getItem(key) : memory[key];
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      try {
        const ls = backend();
        if (ls) ls.setItem(key, raw);
        else memory[key] = raw;
        return true;
      } catch (e) {
        memory[key] = raw;
        return false;
      }
    },
    remove(key) {
      try {
        const ls = backend();
        if (ls) ls.removeItem(key);
      } catch (e) {
        /* sin acceso al almacenamiento */
      }
      delete memory[key];
    },
  };
})();
