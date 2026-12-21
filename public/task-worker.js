self.addEventListener("push", (event) => {
  const { task, lang } = event.data.json();
  event.waitUntil(
    self.registration.showNotification("Household", {
      body:
        lang === "en" ? "You have a new task." : "Sana yeni bir görev atandı.",
      icon: "/icon-192.png",
      tag: "task-" + task,
      data: { task },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL("/", self.location.origin);
  url.hash = "task=" + encodeURIComponent(event.notification.data.task);
  event.waitUntil(self.clients.openWindow(url.href));
});
