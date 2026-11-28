/* Pantalla: Asistente virtual estilo WhatsApp (disponibilidad, precios, estado del pedido, horarios). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const views = (VIL.views = VIL.views || {});

  function thread(cid) {
    const s = VIL.store.state;
    if (!s.chat[cid]) {
      s.chat[cid] = [
        {
          from: 'bot',
          text: '¡Hola! Soy el asistente de Vergara. Puedo informarle sobre disponibilidad, precios y el estado de su pedido.',
          at: Date.now(),
        },
      ];
    }
    return s.chat[cid];
  }

  views.assistant = {
    render(ctx) {
      const { ui, store, services } = VIL;
      const cid = store.state.session.clientId;
      const customer = store.customer(cid);
      const msgs = thread(cid);
      return `
      <div class="page-head">
        <div><h1>Asistente virtual</h1><p>Respuestas automáticas las 24 horas. Escriba como lo haría por WhatsApp.</p></div>
        <button class="btn btn-ghost btn-sm" data-action="clear-chat">${ui.icon('trash')}Limpiar conversación</button>
      </div>
      <section class="card card-flush chat" aria-label="Conversación con el asistente">
        <div class="chat-head">
          <span class="chat-avatar">${ui.icon('chat')}</span>
          <div><strong>Vergara · Asistente</strong><small>${ui.esc(customer.name)} · en línea</small></div>
        </div>
        <div class="chat-body" id="chat-body" role="log" aria-live="polite">
          ${msgs
            .map((m) => `<div class="msg msg-${m.from}">${ui.esc(m.text)}<time>${ui.time(m.at)}</time></div>`)
            .join('')}
        </div>
        <div class="chat-quick" role="group" aria-label="Preguntas frecuentes">
          ${services.chatbot.QUICK.map((q) => `<button class="chip" data-action="quick" data-q="${ui.esc(q)}">${ui.esc(q)}</button>`).join('')}
        </div>
        <form class="chat-form" data-action="send">
          <label class="sr-only" for="chat-input">Escriba su consulta</label>
          <input class="input" id="chat-input" placeholder="Escriba su consulta…" autocomplete="off" maxlength="300">
          <button class="btn btn-primary" type="submit">${ui.icon('send')}<span class="btn-label-hide">Enviar</span></button>
        </form>
      </section>`;
    },

    mount(root, ctx) {
      const { store, services } = VIL;
      const cid = store.state.session.clientId;
      const body = root.querySelector('#chat-body');
      body.scrollTop = body.scrollHeight;

      const ask = (text) => {
        const t = String(text || '').trim();
        if (!t) return;
        const msgs = thread(cid);
        msgs.push({ from: 'user', text: t, at: Date.now() });
        msgs.push({ from: 'bot', text: services.chatbot.reply(t, cid), at: Date.now() });
        if (msgs.length > 60) msgs.splice(0, msgs.length - 60);
        store.commit();
        const input = document.getElementById('chat-input');
        if (input) input.focus();
      };

      root.addEventListener('submit', (e) => {
        e.preventDefault();
        ask(root.querySelector('#chat-input').value);
      });
      root.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action]');
        if (!el) return;
        if (el.dataset.action === 'quick') ask(el.dataset.q);
        if (el.dataset.action === 'clear-chat') {
          delete store.state.chat[cid];
          store.commit();
        }
      });
    },
  };
})();
