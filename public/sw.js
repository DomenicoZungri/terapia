self.onpush = (e) =>
  e.waitUntil(
    self.registration.showNotification("Terapia", {
      body: "Apri l’agenda per verificare le conferme.",
      icon: "/terapia-192.png",
      tag: "agenda",
    }),
  );
self.onnotificationclick = (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
};
