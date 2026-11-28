/* Pruebas unitarias de los 6 algoritmos de IA y de las reglas de negocio.
 * Se ejecutan en el navegador (tests.html) y en Node (npm test).
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const T = (VIL.tests = []);
  const test = (group, name, fn) => T.push({ group, name, fn });

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'La condición no se cumple');
  }
  function close(a, b, tol, msg) {
    if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg || 'Valores distintos'}: ${a} vs ${b} (tolerancia ${tol})`);
  }
  function equal(a, b, msg) {
    if (a !== b) throw new Error(`${msg || 'Se esperaba igualdad'}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
  }
  function blobs(centers, perBlob, spread, seed) {
    const rng = VIL.ml.mulberry32(seed);
    const X = [];
    const y = [];
    centers.forEach((c, k) => {
      for (let i = 0; i < perBlob; i++) {
        X.push(c.map((v) => v + (rng() - 0.5) * 2 * spread));
        y.push(k);
      }
    });
    return { X, y };
  }
  const ml = () => VIL.ml;
  const S = () => VIL.services;

  /* ---------- Regresión lineal ---------- */
  test('Regresión lineal', 'El gradiente descendente converge a la solución de mínimos cuadrados', () => {
    const rng = ml().mulberry32(5);
    const xs = Array.from({ length: 52 }, (_, i) => i);
    const ys = xs.map((x) => 40 + 1.7 * x + (rng() - 0.5) * 20);
    const gd = new (ml().LinearRegression)().fit(xs, ys);
    const ols = ml().olsClosedForm(xs, ys);
    close(gd.slope, ols.slope, 1e-6, 'Pendiente');
    close(gd.intercept, ols.intercept, 1e-4, 'Intercepto');
  });

  test('Regresión lineal', 'Una recta perfecta da R² = 1 y predice exacto', () => {
    const xs = [0, 1, 2, 3, 4, 5];
    const ys = xs.map((x) => 3 * x + 2);
    const m = new (ml().LinearRegression)().fit(xs, ys);
    close(m.r2(xs, ys), 1, 1e-9, 'R²');
    close(m.predict(10), 32, 1e-6, 'Predicción en x = 10');
  });

  test('Regresión lineal', 'La pérdida (MSE) disminuye durante el entrenamiento', () => {
    const xs = Array.from({ length: 30 }, (_, i) => i);
    const ys = xs.map((x) => 5 + 0.5 * x + Math.sin(x));
    const m = new (ml().LinearRegression)({ epochs: 300 }).fit(xs, ys);
    assert(m.lossHistory[0] > m.lossHistory[m.lossHistory.length - 1], 'La pérdida final debe ser menor que la inicial');
  });

  test('Regresión lineal', 'La demanda proyectada se reentrena con cada venta nueva', () => {
    const before = S().forecast.model('P07');
    S().orders.create('C05', [{ productId: 'P07', qty: 60 }], 'ventas');
    const after = S().forecast.model('P07');
    assert(after.raw[after.raw.length - 1] === before.raw[before.raw.length - 1] + 60, 'La venta se suma a la semana en curso');
    assert(after.demand30 >= before.demand30, `La demanda no debe bajar (${before.demand30} → ${after.demand30})`);
  });

  /* ---------- A* / rutas ---------- */
  test('A* (rutas)', 'Haversine: Plaza de Armas de Lima → Puente Piedra ≈ 20.6 km', () => {
    const d = ml().haversine({ lat: -12.0464, lng: -77.0428 }, { lat: -11.8636, lng: -77.0742 });
    close(d, 20.6, 0.4, 'Distancia');
  });

  test('A* (rutas)', 'A* encuentra la ruta óptima (igual a la búsqueda exhaustiva)', () => {
    for (const seed of [1, 2, 3, 4]) {
      const rng = ml().mulberry32(seed);
      const depot = { lat: -11.86, lng: -77.07 };
      const stops = Array.from({ length: 7 }, () => ({ lat: -11.86 + (rng() - 0.5) * 0.2, lng: -77.07 + (rng() - 0.5) * 0.2 }));
      const a = ml().aStarRoute(depot, stops);
      const b = ml().bruteForceRoute(depot, stops);
      close(a.distance, b.distance, 1e-9, `Semilla ${seed}`);
      equal(a.order.length, 7, 'Visita todas las paradas');
    }
  });

  test('A* (rutas)', 'A* nunca es peor que vecino más cercano ni que 2-opt', () => {
    const plan = S().routes.plan();
    const depot = VIL.data.warehouse;
    const stops = S().routes.stops();
    const two = ml().twoOpt(depot, stops, ml().nearestNeighborRoute(depot, stops).order);
    assert(plan.distance <= plan.nnDistance + 1e-9, 'A* ≤ vecino más cercano');
    assert(plan.distance <= two.distance + 1e-9, 'A* ≤ 2-opt');
    assert(plan.saving >= 0, 'Ahorro no negativo');
  });

  test('A* (rutas)', 'Casos borde: sin paradas y una sola parada', () => {
    const depot = { lat: 0, lng: 0 };
    equal(ml().aStarRoute(depot, []).distance, 0, 'Sin paradas');
    const one = ml().aStarRoute(depot, [{ lat: 0, lng: 0.01 }]);
    close(one.distance, 2 * ml().haversine(depot, { lat: 0, lng: 0.01 }), 1e-9, 'Ida y vuelta');
  });

  test('A* (rutas)', 'La cola de prioridad (montículo) entrega en orden', () => {
    const h = new (ml().MinHeap)();
    [5, 1, 9, 3, 7, 2].forEach((f) => h.push({ f }));
    const out = [];
    while (h.size) out.push(h.pop().f);
    equal(out.join(','), '1,2,3,5,7,9', 'Orden');
  });

  /* ---------- K-Means ---------- */
  test('K-Means', 'Recupera tres grupos bien separados', () => {
    const { X, y } = blobs([[0, 0], [10, 10], [0, 10]], 20, 1, 3);
    const km = ml().kmeans(X, 3, { seed: 1 });
    for (let k = 0; k < 3; k++) {
      const labels = new Set(km.labels.filter((_, i) => y[i] === k));
      equal(labels.size, 1, `El grupo ${k} queda en un solo clúster`);
    }
    equal(new Set(km.labels).size, 3, 'Tres clústeres distintos');
  });

  test('K-Means', 'El coeficiente de silueta es alto para grupos separados y está en [−1, 1]', () => {
    const { X } = blobs([[0, 0], [10, 10]], 15, 1, 8);
    const km = ml().kmeans(X, 2, { seed: 2 });
    const s = ml().silhouette(X, km.labels);
    assert(s > 0.7 && s <= 1, `Silueta = ${s.toFixed(3)}`);
  });

  test('K-Means', 'Es determinista con la misma semilla', () => {
    const { X } = blobs([[0, 0], [5, 5], [9, 0]], 10, 2, 4);
    const a = ml().kmeans(X, 3, { seed: 9 });
    const b = ml().kmeans(X, 3, { seed: 9 });
    equal(a.labels.join(''), b.labels.join(''), 'Mismas etiquetas');
  });

  test('K-Means', 'Segmentación de clientes: VIP con mayor ticket y "En riesgo" con menor frecuencia', () => {
    const seg = S().analytics.segments();
    equal(seg.summary.length, 4, 'Cuatro segmentos');
    equal(seg.summary.reduce((s, x) => s + x.count, 0), VIL.data.customers.length, 'Todos los clientes asignados');
    const by = Object.fromEntries(seg.summary.map((s) => [s.name, s]));
    assert(seg.summary.every((s) => s.avgTicket <= by.VIP.avgTicket), 'VIP tiene el mayor ticket promedio');
    assert(seg.summary.every((s) => s.avgFreq >= by['En riesgo'].avgFreq), 'En riesgo tiene la menor frecuencia');
  });

  /* ---------- DBSCAN ---------- */
  test('DBSCAN', 'Encuentra dos grupos densos y marca un punto aislado como ruido', () => {
    const { X } = blobs([[0, 0], [5, 5]], 12, 0.5, 6);
    X.push([20, -20]);
    const r = ml().dbscan(X, 1, 4);
    equal(r.clusters, 2, 'Dos clústeres');
    equal(r.noise.length, 1, 'Un punto de ruido');
    equal(r.noise[0], X.length - 1, 'El ruido es el punto aislado');
  });

  test('DBSCAN', 'Detecta los pedidos atípicos del histórico', () => {
    const an = S().analytics.anomalies();
    const injected = VIL.store.history.orders.filter((o) => o.injected).map((o) => o.id);
    injected.forEach((id) => assert(an.flagged.some((f) => f.ref === id), `Se esperaba detectar ${id}`));
    assert(an.flagged.length <= injected.length + 3, `Pocos falsos positivos (${an.flagged.length} marcados)`);
  });

  /* ---------- Árbol de decisión ---------- */
  test('Árbol de decisión', 'Aprende una regla de umbral simple sin errores', () => {
    const X = Array.from({ length: 40 }, (_, i) => [i % 10, (i * 7) % 3]);
    const y = X.map((r) => (r[0] > 5 ? 'Alto' : 'Bajo'));
    const t = new (ml().DecisionTree)({ maxDepth: 3, minSamplesLeaf: 1, minSamplesSplit: 2 }).fit(X, y);
    equal(ml().accuracy(y, t.predict(X)), 1, 'Precisión de entrenamiento');
    equal(t.root.feature, 0, 'Divide por la variable correcta');
    close(t.root.threshold, 5.5, 1e-9, 'Umbral');
  });

  test('Árbol de decisión', 'Respeta la profundidad máxima y sus reglas cubren todos los casos', () => {
    const { X, y } = S().analytics.dataset();
    const t = new (ml().DecisionTree)({ maxDepth: 3 }).fit(X, y);
    assert(t.depth() <= 3, `Profundidad ${t.depth()}`);
    const rules = t.rules(['a', 'b', 'c', 'd']);
    equal(rules.reduce((s, r) => s + r.n, 0), X.length, 'Las hojas suman todos los pedidos');
  });

  test('Árbol de decisión', 'La validación cruzada supera a la clase mayoritaria', () => {
    const cmp = S().analytics.compareModels();
    const { y } = S().analytics.dataset();
    const counts = {};
    y.forEach((l) => (counts[l] = (counts[l] || 0) + 1));
    const base = Math.max(...Object.values(counts)) / y.length;
    assert(cmp.tree3.accuracy > base + 0.1, `Precisión ${cmp.tree3.accuracy.toFixed(3)} vs base ${base.toFixed(3)}`);
    assert(cmp.tree3.accuracy > 0.8, 'Precisión mayor a 80 %');
  });

  test('Árbol de decisión', 'Cada pedido nuevo recibe una clasificación de riesgo', () => {
    const { order } = S().orders.create('C13', [{ productId: 'P01', qty: 30 }], 'ventas');
    assert(['Bajo', 'Medio', 'Alto'].includes(order.risk), `Riesgo: ${order.risk}`);
  });

  /* ---------- SVM y KNN ---------- */
  test('SVM', 'Separa datos linealmente separables al 100 %', () => {
    const { X, y } = blobs([[-3, -3], [3, 3]], 25, 1, 2);
    const yb = y.map((k) => (k ? 1 : -1));
    const svm = new (ml().LinearSVM)().fit(X, yb);
    equal(ml().accuracy(yb, svm.predict(X)), 1, 'Precisión');
  });

  test('KNN', 'Con k = 1 devuelve la etiqueta del vecino más cercano', () => {
    const knn = new (ml().KNN)({ k: 1 }).fit([[0, 0], [10, 10]], ['A', 'B']);
    equal(knn.predictOne([1, 1]), 'A', 'Cerca de A');
    equal(knn.predictOne([9, 8]), 'B', 'Cerca de B');
  });

  test('SVM y KNN', 'La comparación binaria supera la referencia sin modelo', () => {
    const cmp = S().analytics.compareModels();
    equal(cmp.binary.length, 3, 'Tres modelos comparados');
    cmp.binary.forEach((m) => assert(m.accuracy > cmp.baseline, `${m.name}: ${m.accuracy.toFixed(3)} > ${cmp.baseline.toFixed(3)}`));
  });

  /* ---------- Utilidades ---------- */
  test('Utilidades ML', 'k-fold: particiones disjuntas que cubren todos los índices', () => {
    const folds = ml().kFold(23, 5, 1);
    const seen = folds.flatMap((f) => f.test).sort((a, b) => a - b);
    equal(seen.join(','), Array.from({ length: 23 }, (_, i) => i).join(','), 'Cobertura');
    folds.forEach((f) => assert(!f.test.some((i) => f.train.includes(i)), 'Sin fuga entre entrenamiento y prueba'));
  });

  test('Utilidades ML', 'Estandarización: media 0 y desviación 1', () => {
    const X = [[1, 100], [2, 200], [3, 300], [4, 400]];
    const Z = new (ml().Standardizer)().fit(X).transform(X);
    close(ml().mean(Z.map((r) => r[1])), 0, 1e-12, 'Media');
    close(ml().std(Z.map((r) => r[1])), 1, 1e-12, 'Desviación');
  });

  test('Utilidades ML', 'Matriz de confusión', () => {
    const m = ml().confusionMatrix(['a', 'a', 'b', 'b'], ['a', 'b', 'b', 'b'], ['a', 'b']);
    equal(JSON.stringify(m), '[[1,1],[0,2]]', 'Conteos');
  });

  /* ---------- Reglas de negocio ---------- */
  test('Reglas de negocio', 'EOQ = √(2·D·S / H) con la demanda de la IA', () => {
    const p = VIL.store.product('P01');
    const D = (S().forecast.demand30('P01') * 365) / 30;
    const expected = Math.round(Math.sqrt((2 * D * VIL.data.params.orderCost) / (p.cost * VIL.data.params.holdingRate)));
    equal(S().inventory.eoq('P01'), expected, 'EOQ');
  });

  test('Reglas de negocio', 'No se confirma un pedido que supera el stock (y no se descuenta nada)', () => {
    const before = JSON.stringify(VIL.store.state.stock);
    const n = VIL.store.state.orders.length;
    let msg = '';
    try {
      S().orders.create('C01', [{ productId: 'P01', qty: 5 }, { productId: 'P14', qty: 9999 }], 'ventas');
    } catch (e) {
      msg = e.message;
    }
    assert(msg.includes('Stock insuficiente'), 'Debe rechazarse');
    equal(JSON.stringify(VIL.store.state.stock), before, 'El stock no cambia');
    equal(VIL.store.state.orders.length, n, 'No se crea el pedido');
  });

  test('Reglas de negocio', 'Al confirmar se descuenta stock, se registra el movimiento y se notifica', () => {
    const s0 = VIL.store.state.stock.P03;
    const { order } = S().orders.create('C02', [{ productId: 'P03', qty: 7 }], 'cliente');
    equal(VIL.store.state.stock.P03, s0 - 7, 'Stock');
    const mv = VIL.store.state.movements.find((m) => m.ref === order.id);
    assert(mv && mv.qty === -7 && mv.balance === s0 - 7, 'Movimiento con saldo');
    assert(S().notifications.forCustomer('C02').some((n) => n.orderId === order.id && /confirmado/.test(n.text)), 'Notificación');
  });

  test('Reglas de negocio', 'Preparar: pasa a "listo", notifica y no se puede repetir', () => {
    const { order } = S().orders.create('C09', [{ productId: 'P09', qty: 2 }], 'ventas');
    S().orders.prepare(order.id);
    equal(VIL.store.order(order.id).status, 'listo', 'Estado');
    let msg = '';
    try {
      S().orders.prepare(order.id);
    } catch (e) {
      msg = e.message;
    }
    assert(msg.length > 0, 'Segundo intento rechazado');
  });

  test('Reglas de negocio', 'La entrega solo se confirma con firma digital y foto', () => {
    const id = VIL.store.state.orders.find((o) => o.status === 'listo').id;
    let msg = '';
    try {
      S().orders.deliver(id, { receiver: 'Ana', signature: null, photo: null });
    } catch (e) {
      msg = e.message;
    }
    assert(/firma/.test(msg) && /foto/.test(msg), `Mensaje: ${msg}`);
    S().orders.deliver(id, { receiver: 'Ana', signature: 'data:image/png;base64,x', photo: 'data:image/jpeg;base64,y' });
    equal(VIL.store.order(id).status, 'entregado', 'Estado final');
  });

  test('Reglas de negocio', 'Estados de stock: OK, Atención, Reordenar y Agotado', () => {
    const st = (stock) => S().inventory.status({ stock, reorderPoint: 50 }).key;
    equal(st(100), 'ok');
    equal(st(60), 'atencion');
    equal(st(50), 'reordenar');
    equal(st(0), 'agotado');
  });

  test('Reglas de negocio', 'La reposición suma el EOQ a los productos en o bajo el punto de reorden', () => {
    const alerts = S().inventory.alerts().map((p) => ({ id: p.id, stock: p.stock, eoq: S().inventory.eoq(p.id) }));
    assert(alerts.length > 0, 'Hay alertas en los datos de demostración');
    S().inventory.replenish();
    alerts.forEach((a) => equal(VIL.store.state.stock[a.id], a.stock + a.eoq, a.id));
  });

  test('Reglas de negocio', 'Códigos de barras EAN-13 válidos y movimiento por escaneo', () => {
    VIL.data.products.forEach((p) => assert(S().inventory.isValidEAN13(p.barcode), `${p.name}: ${p.barcode}`));
    assert(!S().inventory.isValidEAN13('7751234100010'), 'Dígito de control incorrecto');
    const p = VIL.store.product('P06');
    S().inventory.scan(p.barcode, 4);
    equal(VIL.store.state.stock.P06, p.stock + 4, 'Entrada por escaneo');
  });

  test('Asistente virtual', 'Reconoce la intención y el producto', () => {
    equal(S().chatbot.detect('¿Hay arroz?').intent, 'disponibilidad');
    equal(S().chatbot.detect('Estado de mi pedido').intent, 'pedido');
    equal(S().chatbot.detect('precio del ACEITE').intent, 'precio');
    equal(S().chatbot.detect('horario de entrega').intent, 'horario');
    equal(S().chatbot.detect('¿tienen azúcar?').products[0].id, 'P03', 'Sin tildes');
    assert(S().chatbot.reply('¿Hay arroz?', 'C01').includes('Arroz Extra 5 kg'), 'Respuesta con el producto');
    equal(S().chatbot.detect('¿tienen inca kola?').products[0].id, 'P11', 'Reconoce la marca');
  });

  test('Exportación', 'CSV compatible con Excel (BOM y comillas)', () => {
    const csv = S().exporter.toCSV([['a', 'b'], ['x, y', 'dijo "hola"']]);
    assert(csv.charCodeAt(0) === 0xfeff, 'BOM UTF-8');
    assert(csv.includes('"x, y","dijo ""hola"""'), 'Comillas escapadas');
  });

  test('Tienda', 'El carrito nunca supera el stock disponible', () => {
    const cart = S().cart;
    const stock = VIL.store.state.stock.P14;
    equal(cart.add('P14', 5), 5, 'Agrega 5');
    equal(cart.set('P14', stock + 50), stock, 'Se limita al stock');
    equal(cart.add('P14', -stock), 0, 'Se puede vaciar');
    equal(cart.count(), 0, 'Carrito vacío');
  });

  test('Tienda', 'Fecha de entrega: día siguiente, después del corte +2 días y nunca domingo', () => {
    const at = (y, m, d, h) => new Date(y, m - 1, d, h).getTime();
    const dd = (ts) => S().catalog.deliveryDate(ts);
    equal(dd(at(2026, 11, 25, 10)).getDate(), 26, 'Miércoles 10:00 → jueves');
    equal(dd(at(2026, 11, 25, 16)).getDate(), 27, 'Miércoles 16:00 → viernes');
    equal(dd(at(2026, 11, 28, 10)).getDate(), 30, 'Sábado 10:00 → lunes (domingo no se reparte)');
  });

  test('Tienda', 'Más vendidos y "comprar de nuevo" salen del histórico real', () => {
    const best = S().catalog.bestSellers(16);
    for (let i = 1; i < best.length; i++) assert(S().catalog.soldLastMonth(best[i - 1].id) >= S().catalog.soldLastMonth(best[i].id), 'Orden descendente');
    const usual = S().catalog.usualFor('C01', 3);
    equal(usual.length, 3, 'Tres productos habituales');
    const tops = S().catalog.topByCategory();
    equal(Object.keys(tops).length, VIL.data.categories.length, 'Un n.º 1 por categoría');
  });

  /* ---------- Seguridad ---------- */
  const A = () => S().auth;
  const logout = () => Object.assign(VIL.store.state.session, { user: null, role: null, clientId: null });

  test('Seguridad', 'SHA-256 coincide con los vectores oficiales', () => {
    equal(A().sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'Cadena vacía');
    equal(A().sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', '"abc"');
    equal(A().sha256('Contraseña ñ'), A().sha256('Contraseña ñ'), 'Determinista con UTF-8');
  });

  test('Seguridad', 'Las cuentas solo guardan sal y hash, nunca la contraseña', () => {
    VIL.data.accounts.forEach((a) => {
      assert(/^[0-9a-f]{16}$/.test(a.salt) && /^[0-9a-f]{64}$/.test(a.hash), a.user);
      assert(!('password' in a), 'Sin contraseña en texto plano');
    });
    const g = A().account('gerencia@vergara.pe');
    equal(A().hashPassword('Gerencia#2026', g.salt), g.hash, 'El hash de la cuenta de gerencia es correcto');
  });

  test('Seguridad', 'Inicio de sesión: correcto, incorrecto (mensaje genérico) y sin distinguir mayúsculas en el correo', () => {
    const bad = A().login('ventas@vergara.pe', 'otra');
    assert(!bad.ok && bad.error === 'Usuario o contraseña incorrectos.', 'Contraseña incorrecta');
    const ghost = A().login('noexiste@vergara.pe', 'x');
    equal(ghost.error, bad.error, 'Mismo mensaje si el usuario no existe');
    const ok = A().login('  VENTAS@vergara.pe ', 'Ventas#2026');
    assert(ok.ok, 'Ingreso correcto');
    equal(VIL.store.state.session.role, 'ventas', 'Rol de la sesión');
    logout();
  });

  test('Seguridad', 'Bloqueo tras 5 intentos fallidos y desbloqueo a los 2 minutos', () => {
    const t0 = Date.now();
    let r;
    for (let i = 0; i < 5; i++) r = A().login('almacen@vergara.pe', 'mal', t0 + i);
    assert(r.locked, 'Quinto intento bloquea');
    assert(!A().login('almacen@vergara.pe', 'Almacen#2026', t0 + 1000).ok, 'Bloqueada aunque la clave sea correcta');
    assert(A().login('almacen@vergara.pe', 'Almacen#2026', t0 + A().LOCK_MS + 10).ok, 'Se desbloquea al pasar el tiempo');
    logout();
  });

  test('Seguridad', 'La sesión expira tras 15 minutos sin actividad', () => {
    const t0 = Date.now();
    A().login('reparto@vergara.pe', 'Reparto#2026', t0);
    assert(!A().isExpired(t0 + 60000), 'Activa al minuto');
    assert(A().isExpired(t0 + A().IDLE_MS + 1000), 'Expirada después de 15 min');
    logout();
  });

  test('Permisos', 'Cada cuenta ve solo lo que le corresponde', () => {
    const check = (user, pass, yes, no) => {
      A().login(user, pass);
      yes.forEach((p) => assert(A().can(p), `${user} debe tener ${p}`));
      no.forEach((p) => assert(!A().can(p), `${user} no debe tener ${p}`));
      logout();
    };
    check('losolivos@bodega.pe', 'Bodega#2026', ['tienda.comprar', 'pedidos.propios', 'asistente.usar'], ['ventas.ver', 'almacen.ver', 'usuarios.gestionar']);
    check('ventas@vergara.pe', 'Ventas#2026', ['ventas.ver', 'factura.ver'], ['ventas.exportar', 'costos.ver']);
    check('jefe.ventas@vergara.pe', 'JefeVentas#2026', ['ventas.exportar', 'costos.ver'], ['usuarios.gestionar', 'almacen.mover']);
    check('ventas2@vergara.pe', 'Ventas#2026', ['ventas.ver'], ['factura.ver', 'pedidos.rastrear']);
    check('gerencia@vergara.pe', 'Gerencia#2026', ['usuarios.gestionar', 'dashboard.ver', 'almacen.ver'], ['almacen.mover', 'reparto.entregar']);
  });

  test('Permisos', 'Un cliente solo abre sus propios pedidos y facturas', () => {
    A().login('losolivos@bodega.pe', 'Bodega#2026');
    const mine = VIL.store.state.orders.find((o) => o.customerId === 'C01');
    const other = VIL.store.state.orders.find((o) => o.customerId !== 'C01');
    assert(A().canSeeOrder(mine, 'factura.ver'), 'Su factura');
    assert(!A().canSeeOrder(other, 'factura.ver'), 'No la de otra bodega');
    logout();
  });

  test('Gerencia', 'Crea cuentas de personal con contraseña temporal, pero no de clientes', () => {
    A().enforce = true;
    try {
      A().login('gerencia@vergara.pe', 'Gerencia#2026');
      const res = A().createAccount({ name: 'Rosa Paredes', user: 'rosa.paredes@vergara.pe', profile: 'repartidor' });
      assert(res.account.mustChange && res.temporaryPassword.length >= 8, 'Cuenta con contraseña temporal');
      let msg = '';
      try {
        A().createAccount({ name: 'Bodega X', user: 'x@bodega.pe', profile: 'cliente' });
      } catch (e) {
        msg = e.message;
      }
      assert(/no de clientes/.test(msg), 'No puede crear clientes');
      logout();
      const r = A().login('rosa.paredes@vergara.pe', res.temporaryPassword);
      assert(r.ok && r.mustChange, 'Primer ingreso exige cambiar la contraseña');
      A().changePassword(res.temporaryPassword, 'Repartos2026');
      assert(!A().current().mustChange, 'Contraseña propia guardada');
      logout();
    } finally {
      A().enforce = false;
      logout();
    }
  });

  test('Gerencia', 'Asigna y quita permisos; los servicios los respetan', () => {
    A().enforce = true;
    try {
      A().login('gerencia@vergara.pe', 'Gerencia#2026');
      const base = [...A().permsOf(A().account('ventas@vergara.pe'))];
      A().setPerms('ventas@vergara.pe', base.concat('ventas.exportar'));
      logout();
      A().login('ventas@vergara.pe', 'Ventas#2026');
      assert(A().can('ventas.exportar'), 'Ahora puede descargar el Excel');
      let msg = '';
      try {
        S().inventory.replenish();
      } catch (e) {
        msg = e.message;
      }
      assert(/permiso/.test(msg), 'Sin permiso de almacén, la reposición se rechaza');
      logout();
    } finally {
      A().enforce = false;
      logout();
    }
  });

  test('Seguridad', 'Política de contraseñas', () => {
    assert(A().validatePassword('corta').length > 0, 'Corta');
    assert(A().validatePassword('sinmayuscula1').length > 0, 'Sin mayúscula');
    equal(A().validatePassword('Segura2026').length, 0, 'Válida');
  });

  /* ---------- Excel y factura ---------- */
  test('Excel', 'El archivo .xlsx es un ZIP válido con sus partes', () => {
    const bytes = S().xlsx.build([{ name: 'Hoja', rows: [['a', 1, { v: 2, f: 'B1*2' }]] }]);
    equal(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]), 'PK\u0003\u0004', 'Firma ZIP');
    const tail = bytes.slice(-22);
    equal(tail[0] | (tail[1] << 8) | (tail[2] << 16) | (tail[3] << 24), 0x06054b50, 'Fin de directorio central');
    equal(tail[10] | (tail[11] << 8), 8, 'Ocho partes en el paquete');
    equal(S().xlsx.crc32(Array.from('The quick brown fox jumps over the lazy dog', (c) => c.charCodeAt(0))), 0x414fa339, 'CRC-32');
  });

  test('Excel', 'El libro de ventas trae 4 hojas y los costos solo con permiso', () => {
    const orders = S().orders.list({});
    const sin = S().reports.salesWorkbook({ orders, includeCosts: false });
    const con = S().reports.salesWorkbook({ orders, includeCosts: true });
    equal(sin.map((s) => s.name).join(','), 'Resumen,Pedidos,Detalle,Por producto', 'Hojas');
    const head = (wb) => wb[1].rows[3].map((c) => c.v);
    assert(!head(sin).includes('Margen') && head(con).includes('Margen'), 'Columna de margen solo con costos');
    const totalCell = con[1].rows[con[1].rows.length - 1][10];
    close(totalCell.v, orders.reduce((s, o) => s + o.total, 0), 0.001, 'Total de la hoja Pedidos');
  });

  test('Factura', 'IGV 18 % y monto en letras', () => {
    const r = S().reports;
    const sp = r.split(118);
    equal(sp.base, 100, 'Base');
    equal(sp.igv, 18, 'IGV');
    equal(r.amountInWords(350), 'TRESCIENTOS CINCUENTA CON 00/100 SOLES');
    equal(r.amountInWords(1021.5), 'MIL VEINTIUNO CON 50/100 SOLES');
    equal(r.amountInWords(21000), 'VEINTIÚN MIL CON 00/100 SOLES');
    const inv = r.invoice(VIL.store.state.orders[0]);
    close(inv.base + inv.igv, inv.total, 0.001, 'Base + IGV = total');
    equal(inv.number, 'F001-00000001', 'Serie y número');
  });

  test('Google Maps', 'Rastreo: mapa incrustado, enlace oficial y hora estimada', () => {
    const o = VIL.store.state.orders.find((x) => x.status === 'listo');
    const t = S().tracking.order(o);
    assert(t.embed.startsWith('https://maps.google.com/maps?') && t.embed.includes('output=embed'), 'Mapa incrustado');
    assert(t.open.startsWith('https://www.google.com/maps/dir/?api=1'), 'Enlace oficial');
    assert(t.seq >= 1 && t.seq <= t.totalStops && t.minutes > 0, 'Parada y tiempo estimado');
    VIL.store.state.gps = { lat: -11.87, lng: -77.08, accuracy: 12, at: Date.now() };
    equal(S().tracking.truck().source, 'gps', 'Usa el GPS del repartidor si está activo');
  });

  test('Recomendaciones', 'Sugiere productos complementarios que no están en el carrito', () => {
    const recs = S().orders.recommendations(['P01'], 3);
    assert(recs.length > 0, 'Hay recomendaciones');
    recs.forEach((r) => assert(r.product.id !== 'P01' && r.lift > 1, `${r.product.name} (lift ${r.lift.toFixed(2)})`));
  });
})();
