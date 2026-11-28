/* Capa de Datos · datos iniciales de Distribuidora Vergara S.A.C.
 * Productos, clientes (Lima Norte), roles, parámetros de cálculo y un generador
 * determinista del histórico de 12 meses que alimenta los modelos de IA.
 * Las coordenadas y cifras son de demostración.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});

  function ean13(base12) {
    const sum = base12.split('').reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
    return base12 + ((10 - (sum % 10)) % 10);
  }

  const company = {
    name: 'Distribuidora Vergara S.A.C.',
    product: 'Vergara Intelligent Logistics',
    city: 'Puente Piedra, Lima',
  };

  const warehouse = { id: 'ALM', name: 'Almacén Vergara', district: 'Puente Piedra', lat: -11.8636, lng: -77.0742 };

  const params = {
    orderCost: 30, // S: costo por pedido de reposición (S/)
    holdingRate: 0.25, // H = 25 % del costo unitario por año
    costPerKm: 1.5, // costo de distribución por km (S/)
    attentionRate: 1.2, // stock ≤ 1.2 × punto de reorden → "Atención"
    deliveryHours: 'lunes a sábado, de 8:00 a 18:00',
    cutoffHour: 14, // pedidos confirmados antes de esta hora salen al día siguiente
  };

  // Cada rol ve solo sus pantallas. La tienda (con producto y carrito) es pública para explorar;
  // para confirmar un pedido hay que ingresar como Cliente o Ventas.
  const roles = {
    cliente: {
      label: 'Cliente',
      desc: 'Compra en la tienda y sigue sus pedidos',
      screens: ['tienda', 'pedidos', 'asistente'],
    },
    ventas: {
      label: 'Ventas',
      desc: 'Registra pedidos por cuenta del cliente y revisa ventas',
      screens: ['tienda', 'pedidos', 'ventas'],
    },
    almacen: {
      label: 'Almacén',
      desc: 'Controla inventario y prepara pedidos',
      screens: ['almacen'],
    },
    repartidor: {
      label: 'Repartidor',
      desc: 'Sigue la ruta y confirma entregas',
      screens: ['distribucion'],
    },
    gerencia: {
      label: 'Gerencia',
      desc: 'Ve todos los módulos y los indicadores',
      screens: ['dashboard', 'ia', 'ventas', 'almacen', 'distribucion'],
    },
  };

  const categories = ['Abarrotes', 'Lácteos', 'Bebidas', 'Limpieza', 'Cuidado personal'];

  // pop = probabilidad de aparecer en un pedido · qty = unidades base por línea
  // trend = variación de la demanda a lo largo del año · season = amplitud estacional (pico en verano)
  const products = [
    ['P01', 'Arroz 5 kg', 'Abarrotes', 24.0, 20.0, 310, 140, 0.6, 4, 0.6, 0.04, ['arroz']],
    ['P02', 'Aceite 1 L', 'Abarrotes', 9.5, 7.8, 118, 130, 0.55, 5, 0.5, 0.04, ['aceite']],
    ['P03', 'Azúcar 1 kg', 'Abarrotes', 4.2, 3.4, 240, 60, 0.5, 5, 0.3, 0.06, ['azucar']],
    ['P04', 'Fideos 500 g', 'Abarrotes', 3.2, 2.4, 172, 150, 0.5, 6, 0.45, 0.05, ['fideos', 'fideo', 'tallarin', 'spaghetti']],
    ['P05', 'Leche 400 g', 'Lácteos', 4.8, 3.9, 95, 160, 0.45, 6, 0.4, 0.04, ['leche']],
    ['P06', 'Atún 170 g', 'Abarrotes', 6.5, 5.1, 150, 60, 0.3, 4, 0.5, 0.03, ['atun']],
    ['P07', 'Avena 900 g', 'Abarrotes', 8.9, 7.0, 210, 80, 0.25, 3, 0.7, 0.03, ['avena']],
    ['P08', 'Lentejas 1 kg', 'Abarrotes', 7.5, 5.9, 70, 20, 0.25, 3, -0.45, 0.03, ['lentejas', 'lenteja', 'menestra']],
    ['P09', 'Sal 1 kg', 'Abarrotes', 1.8, 1.2, 260, 80, 0.3, 4, 0.1, 0.02, ['sal']],
    ['P10', 'Galletas de soda x6', 'Abarrotes', 5.5, 4.2, 86, 75, 0.35, 5, 0.4, 0.08, ['galletas', 'galleta']],
    ['P11', 'Gaseosa 3 L', 'Bebidas', 10.5, 8.2, 130, 45, 0.4, 4, 0.3, 0.3, ['gaseosa', 'gaseosas', 'refresco']],
    ['P12', 'Agua mineral 2.5 L', 'Bebidas', 4.5, 3.2, 230, 90, 0.35, 6, 0.4, 0.35, ['agua']],
    ['P13', 'Detergente 900 g', 'Limpieza', 12.9, 10.1, 120, 50, 0.25, 2, 0.3, 0.02, ['detergente']],
    ['P14', 'Jabón de tocador x3', 'Cuidado personal', 7.2, 5.5, 18, 20, 0.2, 2, 0.2, 0.02, ['jabon', 'jabones']],
    ['P15', 'Papel higiénico x4', 'Cuidado personal', 6.9, 5.3, 150, 60, 0.3, 3, 0.35, 0.02, ['papel']],
    ['P16', 'Café instantáneo 180 g', 'Abarrotes', 17.9, 14.2, 34, 10, 0.15, 1, 0.8, 0.03, ['cafe']],
  ].map(([id, name, category, price, cost, stock, reorderPoint, pop, qty, trend, season, keywords], i) => ({
    id,
    name,
    category,
    price,
    cost,
    stock,
    reorderPoint,
    barcode: ean13('7751234' + String(10001 + i * 7).padStart(5, '0')),
    keywords,
    gen: { pop, qty, trend, season },
  }));

  // Ilustración de cada producto (se dibuja en SVG, sin imágenes externas)
  const art = {
    P01: { shape: 'bag', body: '#f4efe4', accent: '#b0123b', label: 'ARROZ', size: '5 kg' },
    P02: { shape: 'bottle', body: '#f3c623', accent: '#b0123b', label: 'ACEITE', size: '1 L' },
    P03: { shape: 'bag', body: '#c08a52', accent: '#5b3a1e', label: 'AZÚCAR', size: '1 kg' },
    P04: { shape: 'pouch', body: '#f2d27c', accent: '#1d4fa3', label: 'FIDEOS', size: '500 g' },
    P05: { shape: 'can', body: '#1f5fbf', accent: '#ffffff', label: 'LECHE', size: '400 g' },
    P06: { shape: 'tin', body: '#c62828', accent: '#f5f5f5', label: 'ATÚN', size: '170 g' },
    P07: { shape: 'canister', body: '#d9b44a', accent: '#6b4a12', label: 'AVENA', size: '900 g' },
    P08: { shape: 'bag', body: '#9c7a46', accent: '#2f5d2f', label: 'LENTEJAS', size: '1 kg' },
    P09: { shape: 'bag', body: '#eef3fa', accent: '#1565c0', label: 'SAL', size: '1 kg' },
    P10: { shape: 'box', body: '#e9b949', accent: '#b71c1c', label: 'SODA', size: 'x6' },
    P11: { shape: 'bottle', body: '#3a1a10', accent: '#c62828', label: 'GASEOSA', size: '3 L', tall: true },
    P12: { shape: 'bottle', body: '#cfe7fb', accent: '#1565c0', label: 'AGUA', size: '2.5 L', tall: true },
    P13: { shape: 'pouch', body: '#1f6fd1', accent: '#ffd54f', label: 'DETERGENTE', size: '900 g' },
    P14: { shape: 'bars', body: '#f6bfd3', accent: '#ad1457', label: 'JABÓN', size: 'x3' },
    P15: { shape: 'rolls', body: '#ffffff', accent: '#1e88e5', label: 'PAPEL', size: 'x4' },
    P16: { shape: 'jar', body: '#4e342e', accent: '#b0123b', label: 'CAFÉ', size: '180 g' },
  };
  products.forEach((p) => (p.art = art[p.id]));

  // Descripción por categoría ("Acerca de este producto")
  const about = {
    Abarrotes: [
      'Producto de primera necesidad y alta rotación en bodegas y minimarkets.',
      'Ideal para la reposición semanal: pida por unidad o por volumen.',
      'Conservar en un lugar fresco y seco, lejos de la humedad.',
    ],
    Lácteos: [
      'Leche evaporada entera, la más pedida para el desayuno familiar.',
      'Lata resistente al transporte y al almacenamiento prolongado.',
      'Una vez abierta, refrigerar y consumir en 48 horas.',
    ],
    Bebidas: [
      'Formato familiar de alta rotación, con picos de demanda en verano.',
      'La IA de Vergara anticipa la temporada para que no le falte stock.',
      'Mantener lejos del sol directo.',
    ],
    Limpieza: [
      'Para el lavado diario de ropa a mano o en lavadora.',
      'Rinde más por kilo que los formatos pequeños.',
      'Mantener fuera del alcance de los niños.',
    ],
    'Cuidado personal': [
      'Paquete múltiple con mejor precio por unidad.',
      'Producto de reposición constante en bodegas de barrio.',
      'Almacenar en un lugar seco.',
    ],
  };

  // Arquetipos que usa el generador: frecuencia (pedidos/mes), tamaño y amplitud de canasta
  const archetypes = {
    vip: { freq: 9, size: 2.4, breadth: 1.2 },
    rec: { freq: 5.5, size: 1.3, breadth: 1.0 },
    occ: { freq: 2.5, size: 1.0, breadth: 0.85 },
    risk: { freq: 1.2, size: 0.6, breadth: 0.7, decline: true },
  };

  const customers = [
    ['C01', 'Bodega Los Olivos', 'Los Olivos', -11.9695, -77.0705, 'vip'],
    ['C02', 'Minimarket Aurora', 'Comas', -11.9325, -77.056, 'rec'],
    ['C03', 'Bodega San José', 'Puente Piedra', -11.858, -77.0805, 'occ'],
    ['C04', 'Tienda Doña Rosa', 'Puente Piedra', -11.8705, -77.069, 'rec'],
    ['C05', 'Minimarket El Progreso', 'Carabayllo', -11.879, -77.0415, 'vip'],
    ['C06', 'Bodega Santa Rosa', 'Puente Piedra', -11.85, -77.073, 'occ'],
    ['C07', 'Market Zapallal', 'Puente Piedra', -11.834, -77.0985, 'vip'],
    ['C08', 'Bodega Don Lucho', 'Comas', -11.944, -77.0475, 'rec'],
    ['C09', 'Abarrotes La Ensenada', 'Puente Piedra', -11.8455, -77.06, 'occ'],
    ['C10', 'Minimarket Shangri-La', 'Puente Piedra', -11.8775, -77.0905, 'rec'],
    ['C11', 'Bodega El Trébol', 'Carabayllo', -11.8925, -77.031, 'risk'],
    ['C12', 'Tienda Mi Barrio', 'Los Olivos', -11.958, -77.079, 'occ'],
    ['C13', 'Bodega Las Lomas', 'Ancón', -11.774, -77.152, 'risk'],
    ['C14', 'Minimarket Santa Isabel', 'Carabayllo', -11.8995, -77.048, 'vip'],
    ['C15', 'Bodega La Económica', 'Comas', -11.92, -77.04, 'risk'],
    ['C16', 'Abarrotes Doña Juana', 'Independencia', -11.993, -77.057, 'occ'],
    ['C17', 'Bodega El Paraíso', 'Puente Piedra', -11.862, -77.101, 'rec'],
    ['C18', 'Minimarket Primavera', 'San Martín de Porres', -12.001, -77.083, 'risk'],
  ].map(([id, name, district, lat, lng, archetype]) => ({ id, name, district, lat, lng, archetype }));

  /** Pedidos del día con los que arranca la demostración. */
  const seedOrders = [
    { customer: 'C01', items: [['P01', 10], ['P02', 5]], status: 'entregado', minAgo: 1560, prepMin: 32, deliverMinAgo: 1320, receiver: 'Carlos Mendoza' },
    { customer: 'C02', items: [['P05', 3]], status: 'listo', minAgo: 300, prepMin: 25 },
    { customer: 'C04', items: [['P02', 2]], status: 'pendiente', minAgo: 40 },
    { customer: 'C03', items: [['P03', 6], ['P04', 12], ['P09', 4]], status: 'listo', minAgo: 280, prepMin: 41 },
    { customer: 'C05', items: [['P01', 8], ['P11', 6], ['P12', 10]], status: 'listo', minAgo: 250, prepMin: 36 },
    { customer: 'C07', items: [['P01', 12], ['P02', 10], ['P06', 8]], status: 'listo', minAgo: 230, prepMin: 29 },
    { customer: 'C09', items: [['P10', 6], ['P15', 4]], status: 'listo', minAgo: 210, prepMin: 33 },
    { customer: 'C10', items: [['P04', 10], ['P05', 6], ['P03', 5]], status: 'listo', minAgo: 190, prepMin: 27 },
    { customer: 'C12', items: [['P13', 3], ['P14', 4]], status: 'listo', minAgo: 170, prepMin: 38 },
    { customer: 'C14', items: [['P01', 6], ['P16', 2], ['P07', 4]], status: 'listo', minAgo: 150, prepMin: 31 },
    { customer: 'C08', items: [['P11', 4], ['P12', 6]], status: 'pendiente', minAgo: 25 },
  ];

  const seedMovements = [{ product: 'P05', qty: 20, reason: 'Entrada manual', minAgo: 200 }];

  const WEEKS = 52;
  const DAY = 86400000;

  function startOfWeek(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    const dow = (d.getDay() + 6) % 7; // lunes = 0
    return d.getTime() - dow * DAY;
  }

  /**
   * Genera 52 semanas de pedidos históricos (determinista con semilla).
   * Devuelve pedidos con etiqueta de riesgo y las ventas semanales por producto.
   */
  function buildHistory(now = Date.now()) {
    const ml = VIL.ml;
    const rng = ml.mulberry32(2026);
    const currentWeek = startOfWeek(now);
    const firstWeek = currentWeek - WEEKS * 7 * DAY;
    const orders = [];

    customers.forEach((c) => {
      const a = archetypes[c.archetype];
      const jitter = 0.85 + rng() * 0.3;
      // canasta habitual: cada bodega repite casi siempre los mismos productos
      const basket = products.map((p) => (rng() < p.gen.pop * a.breadth ? 0.9 : 0.08));
      for (let w = 0; w < WEEKS; w++) {
        const weekStart = firstWeek + w * 7 * DAY;
        let rate = (a.freq * jitter) / 4.33;
        if (a.decline) rate *= 1.7 - (1.4 * w) / (WEEKS - 1);
        // las bodegas compran con regularidad: parte entera fija + fracción aleatoria
        const nOrders = Math.floor(rate) + (rng() < rate - Math.floor(rate) ? 1 : 0);
        const woy = new Date(weekStart).getMonth() + new Date(weekStart).getDate() / 31; // mes con decimales
        for (let o = 0; o < nOrders; o++) {
          const items = [];
          products.forEach((p, pi) => {
            if (rng() < basket[pi]) {
              const seasonal = 1 + p.gen.season * Math.cos((2 * Math.PI * (woy - 1.2)) / 12);
              const trend = 1 + p.gen.trend * (w / (WEEKS - 1) - 0.5);
              const qty = Math.max(1, Math.round(p.gen.qty * a.size * seasonal * trend * (0.85 + rng() * 0.3)));
              items.push({ productId: p.id, qty, price: p.price });
            }
          });
          if (!items.length) {
            const p = products[Math.floor(rng() * 5)];
            items.push({ productId: p.id, qty: Math.max(1, Math.round(p.gen.qty * a.size)), price: p.price });
          }
          const at = weekStart + Math.floor(rng() * 6) * DAY + (8 + Math.floor(rng() * 9)) * 3600000 + Math.floor(rng() * 60) * 60000;
          orders.push({ customerId: c.id, at, week: w, items });
        }
      }
    });

    // Pedidos atípicos (para que DBSCAN tenga algo que detectar)
    const anomalies = [
      ['C03', 4, [['P01', 140]]],
      ['C12', 3, [['P11', 120], ['P12', 90]]],
      ['C09', 6, [['P09', 300]]],
      ['C16', 2, [['P16', 160], ['P13', 70]]],
      ['C06', 5, [['P02', 260], ['P01', 45]]],
    ];
    anomalies.forEach(([cid, weeksAgo, items]) => {
      const w = WEEKS - weeksAgo;
      orders.push({
        customerId: cid,
        at: firstWeek + w * 7 * DAY + 2 * DAY + 11 * 3600000,
        week: w,
        items: items.map(([pid, qty]) => ({ productId: pid, qty, price: products.find((p) => p.id === pid).price })),
        injected: true,
      });
    });

    orders.sort((x, y) => x.at - y.at);
    const prevByCustomer = {};
    const custById = Object.fromEntries(customers.map((c) => [c.id, c]));
    orders.forEach((o, i) => {
      o.id = 'H' + String(i + 1).padStart(4, '0');
      o.amount = Math.round(o.items.reduce((s, it) => s + it.qty * it.price, 0) * 100) / 100;
      o.units = o.items.reduce((s, it) => s + it.qty, 0);
      o.prevOrders = prevByCustomer[o.customerId] || 0;
      prevByCustomer[o.customerId] = o.prevOrders + 1;
      o.distanceKm = ml.haversine(warehouse, custById[o.customerId]);
      o.risk = o.injected ? 'Alto' : labelRisk(o, rng);
    });

    const weekly = {};
    products.forEach((p) => (weekly[p.id] = new Array(WEEKS).fill(0)));
    orders.forEach((o) => o.items.forEach((it) => (weekly[it.productId][o.week] += it.qty)));
    const weekStarts = Array.from({ length: WEEKS }, (_, w) => firstWeek + w * 7 * DAY);

    return { orders, weekly, weekStarts, currentWeek };
  }

  /** Regla de negocio (desconocida para el modelo) + 8 % de ruido: el árbol debe aprenderla. */
  function labelRisk(o, rng) {
    let score = 0;
    if (o.amount > 700) score += 2;
    else if (o.amount > 380) score += 1;
    if (o.prevOrders < 3) score += 1;
    if (o.prevOrders >= 15) score -= 1;
    if (o.distanceKm > 8) score += 1;
    if (o.units > 70) score += 1;
    let label = score >= 3 ? 'Alto' : score >= 1 ? 'Medio' : 'Bajo';
    if (rng() < 0.08) {
      const others = ['Bajo', 'Medio', 'Alto'].filter((l) => l !== label);
      label = others[Math.floor(rng() * others.length)];
    }
    return label;
  }

  VIL.data = {
    company,
    warehouse,
    params,
    roles,
    categories,
    about,
    products,
    customers,
    archetypes,
    seedOrders,
    seedMovements,
    buildHistory,
    startOfWeek,
    ean13,
    WEEKS,
  };
})();
