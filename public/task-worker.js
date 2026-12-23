self.addEventListener("push", (event) => {
  const { task, lang, kind = "assigned", details = {}, id } = event.data.json();
  const en = lang === "en";
  const amount = (value) =>
    new Intl.NumberFormat(en ? "en-GB" : "tr-TR", {
      style: "currency",
      currency: "TRY",
    }).format(value / 100);
  const messages = {
    assigned: ["Sana yeni bir görev atandı.", "You have a new task."],
    completed: [
      "Atadığın görev tamamlandı.",
      "A task you assigned is complete.",
    ],
    morning: ["Bugünkü görevlerin", "Tasks for today"],
    evening: ["Bugün bitmemiş görevlerin", "Unfinished tasks today"],
    late: ["Dünden kalan görevlerin", "Overdue since yesterday"],
    expense: ["Yeni ortak harcama", "New shared expense"],
    paid: ["Düzenli gider ödendi", "Recurring expense paid"],
    transfer: ["Sana borç ödemesi yapıldı", "Debt payment received"],
    edited: ["Ortak harcama düzenlendi", "Shared expense edited"],
    deleted: ["Ortak harcama silindi", "Shared expense deleted"],
    bill:
      details.lead === 1
        ? ["Yarın ödenecek düzenli giderler", "Recurring expenses due tomorrow"]
        : ["Bugün ödenecek düzenli giderler", "Recurring expenses due today"],
    summary: ["Ay sonu toplam gider", "Month-end spending"],
    budget:
      details.threshold === "over"
        ? ["Bütçe aşımı", "Over budget by"]
        : [
            "Bütçenin %80’ine ulaşıldı. Kalan",
            "80% of budget reached. Remaining",
          ],
  };
  let body = messages[kind]?.[en ? 1 : 0] ?? "Household";
  if (kind === "budget" && details.category)
    body = (en ? "Category budget" : "Kategori bütçesi") + " · " + body;
  if (details.amount != null) body += " · " + amount(details.amount);
  if (details.remaining != null)
    body += " · " + amount(Math.abs(details.remaining));
  if (details.count != null) body += " · " + details.count;
  const chores = ["completed", "morning", "late", "evening"].includes(kind);
  event.waitUntil(
    self.registration.showNotification("Household", {
      body,
      icon: "/icon-192.png",
      tag: id || "task-" + task,
      data: details.home
        ? { home: details.home }
        : kind === "assigned"
          ? { task }
          : {
              page: details.category
                ? "limits"
                : chores
                  ? "chores"
                  : "expenses",
            },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL("/", self.location.origin);
  const { task, page, home } = event.notification.data;
  url.hash = home
    ? "home=" + encodeURIComponent(home)
    : task
      ? "task=" + encodeURIComponent(task)
      : page === "limits"
        ? "limits"
        : page === "chores"
          ? "chores"
          : "expenses";
  event.waitUntil(self.clients.openWindow(url.href));
});
