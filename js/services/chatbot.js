/* Asistente virtual (estilo WhatsApp): detección de intención por palabras clave,
 * sin tildes ni mayúsculas, con reconocimiento de productos por sinónimos.
 */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  const QUICK = ['¿Hay arroz?', 'Precio del aceite', 'Estado de mi pedido', 'Horario de entrega', '¿Qué me recomiendas?'];

  const INTENTS = [
    { name: 'gracias', words: ['gracias', 'graciass', 'agradezco', 'genial', 'perfecto', 'ok'] },
    { name: 'pedido', words: ['estado', 'pedido', 'pedidos', 'orden', 'llega', 'llegara', 'demora', 'seguimiento', 'donde'] },
    { name: 'horario', words: ['horario', 'horarios', 'hora', 'horas', 'reparto', 'reparten', 'atienden', 'abren', 'cuando'] },
    { name: 'precio', words: ['precio', 'precios', 'cuesta', 'cuanto', 'vale', 'costo', 'cuestan'] },
    { name: 'disponibilidad', words: ['hay', 'tienen', 'tiene', 'disponible', 'disponibilidad', 'stock', 'queda', 'quedan', 'venden'] },
    { name: 'recomendar', words: ['recomienda', 'recomiendas', 'recomendacion', 'sugiere', 'sugieres', 'sugerencia', 'combo', 'ademas'] },
    { name: 'catalogo', words: ['catalogo', 'productos', 'lista', 'carta', 'venden', 'ofrecen'] },
    { name: 'saludo', words: ['hola', 'buenas', 'buenos', 'buen', 'saludos', 'hey'] },
  ];

  function tokens(text) {
    return VIL.services.orders
      .normalize(text)
      .replace(/[^a-z0-9ñ\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  const chatbot = {
    QUICK,

    findProducts(words) {
      const set = new Set(words);
      return VIL.store.products().filter((p) => p.keywords.some((k) => set.has(k)));
    },

    detect(text) {
      const words = tokens(text);
      const products = this.findProducts(words);
      const scores = INTENTS.map((it) => ({ name: it.name, score: it.words.filter((w) => words.includes(w)).length }));
      let intent = scores.sort((a, b) => b.score - a.score)[0];
      if (!intent.score) intent = { name: products.length ? 'disponibilidad' : 'desconocido' };
      if (products.length && ['saludo', 'catalogo', 'gracias', 'desconocido'].includes(intent.name)) intent = { name: 'disponibilidad' };
      return { intent: intent.name, products, words };
    },

    reply(text, customerId) {
      const { intent, products } = this.detect(text);
      const ui = VIL.ui;
      const inv = VIL.services.inventory;
      const store = VIL.store;
      const customer = store.customer(customerId);

      switch (intent) {
        case 'saludo':
          return `¡Hola${customer ? `, ${customer.name}` : ''}! Soy el asistente de Vergara. Puedo informarle sobre disponibilidad, precios, el estado de su pedido y horarios de entrega.`;
        case 'gracias':
          return '¡Con gusto! Si necesita algo más, escríbame.';
        case 'disponibilidad':
        case 'precio': {
          if (!products.length) return '¿De qué producto desea saber? Por ejemplo: arroz, aceite, azúcar, fideos o leche.';
          return products
            .map((p) => {
              const a = inv.availability(p);
              if (intent === 'precio') return `${p.name}: ${ui.money(p.price)} por unidad.`;
              if (a.key === 'agotado') {
                const alt = VIL.services.orders.alternative(p);
                return `${p.name}: agotado por el momento.${alt ? ` Le sugiero ${alt.name} (${ui.money(alt.price)}).` : ''}`;
              }
              return `${p.name}: ${a.key === 'bajo' ? 'quedan pocas unidades' : 'disponible'} (${p.stock} unidades). Precio ${ui.money(p.price)}.`;
            })
            .join('\n');
        }
        case 'pedido': {
          if (!customer) return 'Ingrese como cliente para consultar sus pedidos.';
          const last = VIL.services.orders.list({ customerId })[0];
          if (!last) return 'Aún no tiene pedidos registrados. Puede armar uno en el Portal de Clientes.';
          const st = ui.orderStatus[last.status].label;
          const extra =
            last.status === 'pendiente'
              ? ' Lo estamos preparando en almacén.'
              : last.status === 'listo'
              ? ' Ya está en la ruta de reparto de hoy.'
              : ` Recibió ${last.delivery ? last.delivery.receiver : 'su pedido'}.`;
          return `Su último pedido es el #${last.id} por ${ui.money(last.total)}.\nEstado: ${st}.${extra}`;
        }
        case 'horario': {
          const { deliveryHours, cutoffHour } = VIL.data.params;
          return `Repartimos de ${deliveryHours}. Los pedidos confirmados antes de las ${cutoffHour}:00 se entregan al día siguiente.`;
        }
        case 'recomendar': {
          const base = products.length
            ? products.map((p) => p.id)
            : VIL.services.orders.list({ customerId }).flatMap((o) => o.items.map((it) => it.productId));
          const recs = VIL.services.orders.recommendations(base.length ? base : ['P01'], 3);
          if (!recs.length) return 'Por ahora no tengo recomendaciones nuevas para usted.';
          return `Clientes con compras parecidas también llevan:\n${recs
            .map((r) => `• ${r.product.name} (${ui.money(r.product.price)})`)
            .join('\n')}`;
        }
        case 'catalogo':
          return `Trabajamos ${VIL.data.categories.join(', ').toLowerCase()}. Pregunte por un producto, por ejemplo: "¿Hay aceite?".`;
        default:
          return 'No entendí su consulta. Puedo ayudarle con disponibilidad, precios, estado de su pedido u horarios de entrega.';
      }
    },
  };

  services.chatbot = chatbot;
})();
