/* Seguridad: cuentas, contraseñas con hash SHA-256 + sal, bloqueo por intentos fallidos,
 * expiración de sesión por inactividad, permisos por cuenta y bitácora de accesos.
 * En el prototipo corre en el navegador; en producción se valida en el servidor (API REST + JWT).
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  /* ---------- SHA-256 (FIPS 180-4) en JavaScript puro ---------- */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
    0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function utf8(str) {
    const s = unescape(encodeURIComponent(str));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function sha256(message) {
    const bytes = utf8(message);
    const bitLen = bytes.length * 8;
    const total = ((bytes.length + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(total - 8, Math.floor(bitLen / 0x100000000));
    view.setUint32(total - 4, bitLen >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + t1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) >>> 0;
      }
      H[0] += a;
      H[1] += b;
      H[2] += c;
      H[3] += d;
      H[4] += e;
      H[5] += f;
      H[6] += g;
      H[7] += h;
    }
    return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
  }

  /** Hash de contraseña: SHA-256 con sal y 1000 iteraciones (estiramiento de clave). */
  function hashPassword(password, salt, iterations = 1000) {
    let h = sha256(`${salt}|${password}`);
    for (let i = 1; i < iterations; i++) h = sha256(`${h}|${salt}`);
    return h;
  }

  function randomHex(bytes = 8) {
    const arr = new Uint8Array(bytes);
    if (globalThis.crypto && globalThis.crypto.getRandomValues) globalThis.crypto.getRandomValues(arr);
    else for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- Permisos ---------- */
  const PERMISSIONS = [
    { group: 'Tienda', items: [['tienda.ver', 'Ver la tienda y el catálogo'], ['tienda.comprar', 'Registrar pedidos']] },
    {
      group: 'Pedidos',
      items: [
        ['pedidos.propios', 'Ver sus propios pedidos', 'cliente'],
        ['pedidos.clientes', 'Ver los pedidos de cada cliente'],
        ['pedidos.todos', 'Abrir cualquier pedido (rastreo y factura)'],
        ['pedidos.rastrear', 'Rastrear pedidos en Google Maps'],
        ['factura.ver', 'Ver e imprimir facturas'],
      ],
    },
    { group: 'Atención', items: [['asistente.usar', 'Usar el asistente virtual', 'cliente']] },
    { group: 'Ventas', items: [['ventas.ver', 'Ver el panel de ventas'], ['ventas.exportar', 'Descargar el Excel de ventas'], ['costos.ver', 'Ver costos y márgenes']] },
    {
      group: 'Almacén',
      items: [['almacen.ver', 'Ver el inventario'], ['almacen.mover', 'Registrar movimientos (código de barras)'], ['almacen.picking', 'Preparar pedidos (picking)'], ['almacen.reponer', 'Generar reposición EOQ']],
    },
    { group: 'Reparto', items: [['reparto.ver', 'Ver la ruta del día'], ['reparto.entregar', 'Confirmar entregas'], ['reparto.gps', 'Compartir ubicación GPS']] },
    {
      group: 'Gerencia',
      items: [['dashboard.ver', 'Ver el dashboard ejecutivo'], ['ia.ver', 'Ver los modelos de IA'], ['usuarios.gestionar', 'Crear cuentas y asignar permisos']],
    },
  ];
  const PERM_LABEL = Object.fromEntries(PERMISSIONS.flatMap((g) => g.items.map(([k, l]) => [k, l])));
  const CLIENT_ONLY = new Set(PERMISSIONS.flatMap((g) => g.items.filter((i) => i[2] === 'cliente').map((i) => i[0])));

  const MAX_ATTEMPTS = 5;
  const LOCK_MS = 2 * 60 * 1000;
  const IDLE_MS = 15 * 60 * 1000;

  function norm(user) {
    return String(user || '').trim().toLowerCase();
  }

  function sec() {
    const s = VIL.store.state;
    if (!s.security) s.security = { failures: {}, accounts: {}, audit: [] };
    return s.security;
  }

  const auth = {
    PERMISSIONS,
    PERM_LABEL,
    CLIENT_ONLY,
    MAX_ATTEMPTS,
    LOCK_MS,
    IDLE_MS,
    enforce: false,
    sha256,
    hashPassword,

    /* ---------- Cuentas ---------- */
    accounts() {
      const seed = VIL.data.accounts.map((a) => ({ ...a, ...(sec().accounts[a.user] || {}) }));
      const extra = Object.values(sec().accounts).filter((a) => a.created && !VIL.data.accounts.some((s) => s.user === a.user));
      return seed.concat(extra).map((a) => {
        if (a.perms === undefined) delete a.perms;
        if (!a.name && a.customerId) a.name = (VIL.data.customers.find((c) => c.id === a.customerId) || {}).name || a.user;
        return a;
      });
    },

    account(user) {
      const u = norm(user);
      return this.accounts().find((a) => a.user === u) || null;
    },

    profile(acc) {
      return VIL.data.profiles[acc.profile];
    },

    permsOf(acc) {
      return new Set(acc.perms || this.profile(acc).perms);
    },

    current() {
      const user = VIL.store.state.session.user;
      return user ? this.account(user) : null;
    },

    can(perm) {
      const acc = this.current();
      return Boolean(acc && this.permsOf(acc).has(perm));
    },

    canAny(perms) {
      return perms.some((p) => this.can(p));
    },

    /** Para los servicios: lanza un error si la cuenta actual no tiene el permiso. */
    require(perm) {
      if (!this.enforce) return;
      if (!this.can(perm)) {
        this.log('acceso.denegado', `Acción sin permiso: ${PERM_LABEL[perm] || perm}`);
        throw new Error('Su cuenta no tiene permiso para esta acción.');
      }
    },

    /** Acceso a un pedido concreto: propio o con permiso sobre todos. */
    canSeeOrder(order, perm) {
      if (!order || !this.can(perm)) return false;
      if (this.can('pedidos.todos')) return true;
      return this.can('pedidos.propios') && order.customerId === VIL.store.state.session.clientId;
    },

    status(acc, now = Date.now()) {
      if (acc.active === false) return { key: 'inactiva', label: 'Desactivada', tone: 'neutral' };
      const f = sec().failures[acc.user];
      if (f && f.lockedUntil > now) return { key: 'bloqueada', label: 'Bloqueada', tone: 'danger' };
      if (acc.mustChange) return { key: 'temporal', label: 'Contraseña temporal', tone: 'warn' };
      return { key: 'activa', label: 'Activa', tone: 'ok' };
    },

    /* ---------- Inicio y cierre de sesión ---------- */
    login(user, password, now = Date.now()) {
      const u = norm(user);
      const s = sec();
      const f = (s.failures[u] = s.failures[u] || { count: 0, lockedUntil: 0 });
      if (f.lockedUntil > now) {
        this.log('login.bloqueado', 'Intento durante el bloqueo', u, now);
        return { ok: false, locked: true, lockedUntil: f.lockedUntil, error: 'Cuenta bloqueada temporalmente por intentos fallidos.' };
      }
      const acc = this.account(u);
      const valid = acc && acc.active !== false && hashPassword(password, acc.salt) === acc.hash;
      if (!valid) {
        f.count++;
        if (f.count >= MAX_ATTEMPTS) {
          f.lockedUntil = now + LOCK_MS;
          f.count = 0;
          this.log('login.bloqueado', `Bloqueo por ${MAX_ATTEMPTS} intentos fallidos`, u, now);
          VIL.store.save();
          return { ok: false, locked: true, lockedUntil: f.lockedUntil, error: 'Demasiados intentos. La cuenta quedó bloqueada por 2 minutos.' };
        }
        this.log('login.fallido', acc && acc.active === false ? 'Cuenta desactivada' : 'Usuario o contraseña incorrectos', u, now);
        VIL.store.save();
        return { ok: false, remaining: MAX_ATTEMPTS - f.count, error: 'Usuario o contraseña incorrectos.' };
      }
      f.count = 0;
      f.lockedUntil = 0;
      const profile = this.profile(acc);
      Object.assign(VIL.store.state.session, {
        user: acc.user,
        role: profile.role,
        clientId: acc.customerId || null,
        loginAt: now,
        lastActive: now,
      });
      this.update(acc.user, { lastLogin: now });
      this.log('login.ok', `Ingreso como ${profile.label}`, acc.user, now);
      VIL.store.save();
      return { ok: true, account: acc, mustChange: Boolean(acc.mustChange) };
    },

    logout(reason = 'logout') {
      const s = VIL.store.state.session;
      if (s.user) this.log(reason === 'expirada' ? 'sesion.expirada' : 'logout', reason === 'expirada' ? 'Cierre por inactividad' : 'Cierre de sesión', s.user);
      Object.assign(s, { user: null, role: null, clientId: null, loginAt: null, lastActive: null });
      VIL.store.save();
    },

    touch(now = Date.now()) {
      const s = VIL.store.state.session;
      if (s.user) s.lastActive = now;
    },

    isExpired(now = Date.now()) {
      const s = VIL.store.state.session;
      return Boolean(s.user && now - (s.lastActive || 0) > IDLE_MS);
    },

    /* ---------- Contraseñas ---------- */
    validatePassword(p) {
      const errors = [];
      if (String(p).length < 8) errors.push('al menos 8 caracteres');
      if (!/[A-ZÑ]/.test(p)) errors.push('una mayúscula');
      if (!/[a-zñ]/.test(p)) errors.push('una minúscula');
      if (!/\d/.test(p)) errors.push('un número');
      return errors;
    },

    changePassword(current, next) {
      const acc = this.current();
      if (!acc) throw new Error('Inicie sesión.');
      if (hashPassword(current, acc.salt) !== acc.hash) throw new Error('La contraseña actual no es correcta.');
      const errs = this.validatePassword(next);
      if (errs.length) throw new Error(`La nueva contraseña necesita ${errs.join(', ')}.`);
      if (next === current) throw new Error('La nueva contraseña debe ser distinta a la actual.');
      const salt = randomHex(8);
      this.update(acc.user, { salt, hash: hashPassword(next, salt), mustChange: false, passwordChangedAt: Date.now() });
      this.log('password.cambiada', 'Cambio de contraseña', acc.user);
      VIL.store.save();
    },

    temporaryPassword() {
      const words = ['Vergara', 'Bodega', 'Reparto', 'Almacen', 'Ventas', 'Lima'];
      const w = words[Math.floor(Math.random() * words.length)];
      return `${w}-${randomHex(2).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    },

    /* ---------- Gestión de cuentas (Gerencia) ---------- */
    update(user, patch) {
      const s = sec();
      s.accounts[user] = { ...(s.accounts[user] || {}), ...patch };
    },

    staffProfiles() {
      return Object.entries(VIL.data.profiles).filter(([, p]) => p.staff);
    },

    assignablePerms() {
      return PERMISSIONS.map((g) => ({ group: g.group, items: g.items.filter((i) => !CLIENT_ONLY.has(i[0])) })).filter((g) => g.items.length);
    },

    createAccount({ name, user, profile }) {
      this.require('usuarios.gestionar');
      const u = norm(user);
      if (!name || !name.trim()) throw new Error('Ingrese el nombre de la persona.');
      if (!/^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(u)) throw new Error('Ingrese un correo válido como usuario.');
      if (this.account(u)) throw new Error('Ya existe una cuenta con ese correo.');
      const p = VIL.data.profiles[profile];
      if (!p || !p.staff) throw new Error('Gerencia solo puede crear cuentas de personal (no de clientes).');
      const temp = this.temporaryPassword();
      const salt = randomHex(8);
      const creator = VIL.store.state.session.user || 'sistema';
      sec().accounts[u] = {
        user: u,
        name: name.trim(),
        profile,
        salt,
        hash: hashPassword(temp, salt),
        active: true,
        mustChange: true,
        created: true,
        createdBy: creator,
        createdAt: Date.now(),
      };
      this.log('cuenta.creada', `${name.trim()} (${p.label})`, creator);
      VIL.store.commit();
      return { account: this.account(u), temporaryPassword: temp };
    },

    setPerms(user, perms) {
      this.require('usuarios.gestionar');
      const acc = this.account(user);
      if (!acc || !this.profile(acc).staff) throw new Error('Solo se pueden editar cuentas de personal.');
      const clean = perms.filter((p) => PERM_LABEL[p] && !CLIENT_ONLY.has(p));
      if (acc.user === VIL.store.state.session.user && !clean.includes('usuarios.gestionar')) {
        throw new Error('No puede quitarse a sí mismo el permiso de gestionar cuentas.');
      }
      this.update(acc.user, { perms: clean });
      this.log('permisos.cambiados', `${acc.name}: ${clean.length} permisos`);
      VIL.store.commit();
    },

    resetPerms(user) {
      this.require('usuarios.gestionar');
      const acc = this.account(user);
      if (!acc || !this.profile(acc).staff) throw new Error('Solo se pueden editar cuentas de personal.');
      this.update(acc.user, { perms: [...this.profile(acc).perms] });
      this.log('permisos.restablecidos', `${acc.name}: permisos del perfil ${this.profile(acc).label}`);
      VIL.store.commit();
    },

    setActive(user, active) {
      this.require('usuarios.gestionar');
      const acc = this.account(user);
      if (!acc || !this.profile(acc).staff) throw new Error('Solo se pueden gestionar cuentas de personal.');
      if (acc.user === VIL.store.state.session.user) throw new Error('No puede desactivar su propia cuenta.');
      this.update(acc.user, { active });
      this.log(active ? 'cuenta.activada' : 'cuenta.desactivada', acc.name);
      VIL.store.commit();
    },

    unlock(user) {
      this.require('usuarios.gestionar');
      delete sec().failures[norm(user)];
      this.log('cuenta.desbloqueada', norm(user));
      VIL.store.commit();
    },

    resetPassword(user) {
      this.require('usuarios.gestionar');
      const acc = this.account(user);
      if (!acc || !this.profile(acc).staff) throw new Error('Solo se pueden gestionar cuentas de personal.');
      const temp = this.temporaryPassword();
      const salt = randomHex(8);
      this.update(acc.user, { salt, hash: hashPassword(temp, salt), mustChange: true });
      delete sec().failures[acc.user];
      this.log('password.restablecida', acc.name);
      VIL.store.commit();
      return temp;
    },

    /* ---------- Bitácora ---------- */
    log(event, detail, user, at = Date.now()) {
      const s = sec();
      s.audit.push({ at, event, detail, user: user || VIL.store.state.session.user || 'invitado' });
      if (s.audit.length > 300) s.audit.splice(0, s.audit.length - 300);
    },

    audit(limit = 60) {
      return sec().audit.slice(-limit).reverse();
    },
  };

  services.auth = auth;
})();
