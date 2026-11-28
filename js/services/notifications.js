/* Notificaciones automáticas al cliente (pedido confirmado, preparado y entregado). */
(function () {
  'use strict';
  const VIL = (globalThis.VIL = globalThis.VIL || {});
  const services = (VIL.services = VIL.services || {});

  services.notifications = {
    push(customerId, orderId, text) {
      const store = VIL.store;
      const n = { id: store.nextId('notification'), customerId, orderId, text, at: Date.now(), read: false };
      store.state.notifications.push(n);
      return n;
    },
    forCustomer(customerId) {
      return VIL.store.state.notifications.filter((n) => n.customerId === customerId).sort((a, b) => b.at - a.at || b.id - a.id);
    },
    unread(customerId) {
      return this.forCustomer(customerId).filter((n) => !n.read).length;
    },
    markRead(customerId) {
      VIL.store.state.notifications.forEach((n) => {
        if (n.customerId === customerId) n.read = true;
      });
    },
  };
})();
