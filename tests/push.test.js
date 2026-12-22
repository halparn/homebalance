import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { deliver } from "../supabase/functions/task-push/delivery.js";

test("delivery limits destinations, rejects redirects and retires expired devices", async () => {
  const event = { task_id: "work/1" };
  const device = { endpoint: "https://web.push.apple.com/example", lang: "en" };
  const webpush = {
    generateRequestDetails({ endpoint }, body) {
      assert.deepEqual(JSON.parse(body), { task: "work/1", lang: "en" });
      return { endpoint, body };
    },
  };
  const send = (status) => async (url, options) => {
    assert.equal(url, device.endpoint);
    assert.equal(options.redirect, "error");
    return new Response(null, { status });
  };
  for (const status of [404, 410])
    assert.equal(
      await deliver(event, device, {}, webpush, send(status)),
      "expired",
    );
  assert.equal(await deliver(event, device, {}, webpush, send(201)), "sent");
  await assert.rejects(deliver(event, device, {}, webpush, send(500)));
  await assert.rejects(
    deliver(
      event,
      { ...device, endpoint: "https://example.test/" },
      {},
      webpush,
      send(201),
    ),
    /Unsupported/,
  );
});

test("worker localizes private notifications and opens only an internal task link", async () => {
  const events = {};
  let notice, opened;
  const self = {
    location: { origin: "https://home.test" },
    addEventListener: (type, handler) => (events[type] = handler),
    registration: { showNotification: (_, options) => (notice = options) },
    clients: { openWindow: (url) => (opened = url) },
  };
  vm.runInNewContext(readFileSync("public/task-worker.js", "utf8"), {
    self,
    URL,
    encodeURIComponent,
  });
  for (const lang of ["tr", "en"]) {
    const task = "task&2";
    events.push({ data: { json: () => ({ task, lang }) }, waitUntil() {} });
    assert.equal(
      notice.body,
      lang === "en" ? "You have a new task." : "Sana yeni bir görev atandı.",
    );
    events.notificationclick({
      notification: { ...notice, close() {} },
      waitUntil() {},
    });
    assert.equal(opened, "https://home.test/#task=task%262");
    for (const [kind, details, expected, page] of [
      ["paid", { amount: 4225 }, lang === "en" ? "42.25" : "42,25", "expenses"],
      [
        "budget",
        { category: true, threshold: "near", remaining: 100 },
        lang === "en" ? "Category" : "Kategori",
        "limits",
      ],
      ["late", { count: 2 }, lang === "en" ? "Overdue" : "Dünden", "chores"],
      [
        "budget",
        { threshold: "over", remaining: -5050 },
        lang === "en" ? "50.50" : "50,50",
        "expenses",
      ],
      [
        "summary",
        { amount: 10000 },
        lang === "en" ? "Month-end" : "Ay sonu",
        "expenses",
      ],
    ]) {
      events.push({
        data: { json: () => ({ lang, kind, details, id: "event" }) },
        waitUntil() {},
      });
      assert.ok(notice.body.includes(expected), notice.body);
      events.notificationclick({
        notification: { ...notice, close() {} },
        waitUntil() {},
      });
      assert.equal(opened, "https://home.test/#" + page);
    }
  }
});
