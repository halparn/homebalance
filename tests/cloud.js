import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
let home = { version: 0, state: null };
try {
  for (const i of [0, 1]) {
    const p = await browser.newPage({
      viewport: { width: i ? 360 : 390, height: 844 },
    });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => console.error(e));
    let device, preferences;
    const homes = [],
      entries = [];
    await p.addInitScript(() => {
      let sub;
      const registration = {
        pushManager: {
          getSubscription: async () => sub,
          subscribe: async () =>
            (sub = {
              endpoint: "https://fcm.googleapis.com/example",
              toJSON: () => ({
                keys: { p256dh: "a".repeat(87), auth: "b".repeat(22) },
              }),
              unsubscribe: async () => {
                sub = null;
                return true;
              },
            }),
        },
      };
      Object.defineProperty(navigator, "serviceWorker", {
        value: {
          getRegistration: async () => registration,
          register: async () => registration,
          ready: Promise.resolve(registration),
        },
      });
      Notification.requestPermission = async () => "granted";
    });
    await p.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        path = url.pathname;
      if (url.hostname === "home.test") {
        const file =
          path === "/"
            ? "/index.html"
            : ["/about", "/privacy", "/terms"].includes(path)
              ? path + ".html"
              : path;
        const type = {
          ".html": "text/html",
          ".css": "text/css",
          ".js": "application/javascript",
          ".svg": "image/svg+xml",
          ".woff2": "font/woff2",
        }[extname(file)];
        try {
          return await route.fulfill({
            body: await readFile("out" + file),
            contentType: type,
          });
        } catch {
          return route.abort();
        }
      }
      if (url.hostname !== "fixture.supabase.co") return route.abort();
      const send = (json) =>
        route.fulfill({
          json,
          headers: { "access-control-allow-origin": "*" },
        });
      if (path === "/functions/v1/task-push") return send({ key: "fixture" });
      if (path === "/rest/v1/notification_preferences") {
        if (req.method() === "POST") {
          preferences = req.postDataJSON();
          return send([]);
        }
        return send(preferences ? [preferences] : []);
      }
      if (path === "/rest/v1/push_devices") {
        if (req.method() === "DELETE") {
          device = null;
          return send([]);
        }
        if (req.method() === "POST") {
          device = req.postDataJSON();
          return send({ id: "fixture" });
        }
        return send(device ? [{ id: "fixture" }] : []);
      }
      if (path === "/rest/v1/rpc/request_access") {
        assert.deepEqual(req.postDataJSON(), { address: "guest@example.test" });
        return send(null);
      }
      if (path === "/auth/v1/token")
        return send({
          access_token: "fixture",
          token_type: "bearer",
          refresh_token: "fixture",
          expires_in: 3600,
          user: { id: "user" + i, email: "member" + i + "@example.test" },
        });
      if (path === "/rest/v1/homes") return send(homes);
      if (path === "/rest/v1/home_members")
        return send([
          { user_id: "user" + i, name: "Alex", active: true, owner: true },
        ]);
      if (path === "/rest/v1/home_entries") return send(entries);
      if (path === "/rest/v1/rpc/manage_home") {
        const { action, value } = req.postDataJSON();
        assert.equal(action, "create");
        homes.push({ id: "demo", name: value });
        return send("demo");
      }
      if (path === "/rest/v1/rpc/add_home_entry") {
        const { cost, h, participants, label, k } = req.postDataJSON();
        assert.equal(h, "demo");
        assert.equal(cost, 101);
        assert.deepEqual(participants, ["user" + i]);
        entries.push({
          id: "sample",
          kind: k,
          title: label,
          actor: "user" + i,
          amount: cost,
          shares: { ["user" + i]: cost },
          date: "2026-12-23",
        });
        return send(null);
      }
      if (path === "/rest/v1/household_members") return send([{ slot: i }]);
      if (path === "/rest/v1/household") {
        if (req.method() === "PATCH") {
          assert.equal(url.searchParams.get("version"), "eq." + home.version);
          home = req.postDataJSON();
          return send({ version: home.version });
        }
        return send([home]);
      }
      return route.abort();
    });
    await p.goto("https://home.test/");
    if (!i) await p.getByRole("button", { name: "English" }).click();
    await p
      .getByRole("button", {
        name: i ? "Google ile devam et" : "Continue with Google",
      })
      .waitFor();
    await p
      .getByRole("button", { name: i ? "Erişim talep et" : "Request access" })
      .click();
    await p.locator("input[name=address]").fill("guest@example.test");
    await p
      .getByRole("button", { name: i ? "Talebi gönder" : "Send request" })
      .click();
    await p
      .getByText(i ? "Talebiniz alındı." : "Your request has been received.")
      .waitFor();
    await p
      .getByRole("link", { name: i ? "Alesio hakkında" : "About Alesio" })
      .click();
    assert.equal(await p.title(), "Alesio");
    await p.getByRole("heading", { name: "Alesio", exact: true }).waitFor();
    const lang = i ? "tr" : "en";
    const section = p.locator("section[lang=" + lang + "]");
    await section.locator('a[href="/privacy"]').click();
    assert.match(await p.title(), /Privacy Policy.*Alesio/);
    await section.locator('a[href="/terms"]').click();
    assert.match(await p.title(), /Terms of Service.*Alesio/);
    await p.getByRole("link", { name: "Alesio", exact: true }).click();
    await p.locator("input[type=email]").fill("member" + i + "@example.test");
    await p.locator("input[type=password]").fill("test-input");
    await p.locator("form button").click();
    await p
      .getByText(i ? "Aylık harcama" : "Monthly spending", { exact: true })
      .waitFor();
    await p.getByRole("button", { name: i ? "Evlerim" : "My homes" }).click();
    await p
      .getByRole("button", { name: i ? "Ev oluştur" : "Create a home" })
      .click();
    const create = p.locator("form").filter({
      has: p.getByRole("heading", {
        name: i ? "Ev oluştur" : "Create a home",
      }),
    });
    await create.locator("[name=home]").fill("Sample home");
    await create.locator("[name=name]").fill("Alex");
    await create.getByRole("button").click();
    await p
      .locator("summary")
      .filter({ hasText: i ? "Kayıt ekle" : "Add entry" })
      .click();
    await p.locator("[name=label]").fill("Sample groceries");
    await p.locator("[name=cost]").fill("1.01");
    await p
      .getByRole("button", { name: i ? "Kaydet" : "Save", exact: true })
      .click();
    await p.getByText(/Sample groceries/).waitFor();
    await p
      .getByRole("button", {
        name: i ? "İlk evime dön" : "Return to my original home",
      })
      .click();
    if (!i) {
      await p.getByRole("button", { name: "Add expense" }).click();
      await p.locator("input[name=amount]").fill("42.25");
      await p.getByRole("button", { name: "Save" }).click();
    }
    await p
      .locator(".hero h1")
      .filter({ hasText: i ? "42,25" : "42.25" })
      .waitFor();
    assert.equal(home.state.rows[0].amount, 4225);
    assert.equal(home.state.rows[0].who, 0);
    if (i) {
      await p.getByRole("button", { name: "Harcama Ekle" }).click();
      await p.locator("input[name=amount]").fill("42,25");
      await p.getByRole("button", { name: "Kaydet" }).click();
      await p.locator("dialog").waitFor({ state: "hidden" });
      assert.deepEqual(
        home.state.rows.map((r) => [r.who, r.amount]),
        [
          [1, 4225],
          [0, 4225],
        ],
      );
    }
    if (i) {
      await p
        .getByRole("button", { name: "Harcamalar", exact: true })
        .first()
        .click();
      const priorTasks = structuredClone(home.state.tasks);
      await p.getByRole("button", { name: "Düzenli gider ekle" }).click();
      await p.locator("dialog input[name=name]").fill("Rent");
      await p
        .getByRole("button", { name: "Tahmini tutar", exact: true })
        .click();
      await p.locator("dialog input[name=amount]").fill("42,25");
      await p
        .getByRole("button", { name: "Planı kaydet", exact: true })
        .click();
      await p.locator(".fixed-bill").waitFor();
      assert.equal(home.state.fixed[0].amount, 4225);
      assert.equal(home.state.fixed[0].estimated, true);
      await p.getByRole("button", { name: "Ben ödedim" }).click();
      await p.locator("dialog input[name=amount]").fill("50,25");
      await p
        .getByRole("button", { name: "Ödemeyi kaydet", exact: true })
        .click();
      await p
        .locator(".fixed-bill")
        .getByText(/Ödendi/)
        .waitFor();
      assert.equal(home.state.rows[0].who, 1);
      assert.equal(home.state.rows[0].note, "Rent");
      assert.equal(home.state.rows[0].amount, 5025);
      assert.equal(home.state.rows[0].expenseKind, "variable");
      assert.deepEqual(home.state.tasks, priorTasks);
    }
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.setViewportSize({ width: i ? 360 : 390, height: 844 });
    await tap(i ? "Profil" : "Profile");
    await tap(i ? "Bildirimleri aç" : "Turn on notifications");
    const off = i ? "Bildirimleri kapat" : "Turn off notifications";
    await p.getByRole("button", { name: off }).waitFor();
    assert.equal(device.lang, i ? "tr" : "en");
    assert.equal(device.user_id, undefined);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p
      .getByText(i ? "Bildirim tercihleri" : "Notification preferences", {
        exact: true,
      })
      .click();
    for (const name of ["edited", "deleted"])
      assert.equal(
        await p.locator("input[name=" + name + "]").isChecked(),
        false,
      );
    assert.ok(await p.locator("input[name=expense]").isChecked());
    await p.locator("input[name=expense]").uncheck();
    await p.locator("input[name=minimum]").fill(i ? "200,25" : "200.25");
    await tap(i ? "Tercihleri kaydet" : "Save preferences");
    await p
      .getByText(
        i
          ? "Bildirim tercihleri kaydedildi."
          : "Notification preferences saved.",
      )
      .waitFor();
    assert.equal(preferences.minimum, 20025);
    assert.deepEqual(preferences.disabled.sort(), [
      "deleted",
      "edited",
      "expense",
    ]);
    assert.equal(preferences.user_id, "user" + i);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await tap(off);
    await p
      .getByRole("button", {
        name: i ? "Bildirimleri aç" : "Turn on notifications",
      })
      .waitFor();
    assert.equal(device, null);
    await p.evaluate(() => (location.hash = "task=sample"));
    await p
      .getByRole("heading", { name: i ? /Görevler/ : /Tasks/ })
      .first()
      .waitFor();
    if (!i) {
      await tap("Task");
      await p.locator("dialog .pair button").nth(1).click();
      await tap("Save task");
      await p.locator("dialog").waitFor({ state: "hidden" });
      assert.equal(home.state.tasks[0].who, 1);
    }
    await p.locator('[id^="assignment-"]').first().waitFor();
    assert.equal(await p.locator(".bell b").count(), i);
    await tap(i ? "Bildirimler" : "Notifications");
    if (i) {
      assert.equal(await p.locator(".bell b").innerText(), "1");
      await p
        .locator("dialog")
        .getByRole("button", { name: "Tamamla", exact: true })
        .click();
      await p.locator(".bell b").waitFor({ state: "detached" });
    } else {
      await p.getByText("No chores or payments due today.").waitFor();
    }
    await p.evaluate(() => (location.hash = "limits"));
    await p.locator("#category-limits").waitFor();
    await p.close();
  }
  console.log(
    "Next.js browser contract passed with simulated Auth and PostgREST",
  );
} finally {
  await browser.close();
}
