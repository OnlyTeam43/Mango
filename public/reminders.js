self.addEventListener("push", (e) => {
  const { count } = e.data.json();
  e.waitUntil(
    self.registration.showNotification("Mango · Follow-up reminder", {
      body: count + " task(s) due. Open Tasks to review.",
      tag: "mango-reminder",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/?tasks=1"));
});
