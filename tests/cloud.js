import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const browser = await chromium.launch({ channel: "chrome" });
let home = { version: 0, state: null };
try {
  for (const i of [0, 1]) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => console.error(e));
    await p.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        path = url.pathname;
      if (url.hostname === "home.test") {
        const file = path === "/" ? "/index.html" : path;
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
      if (path === "/auth/v1/token")
        return send({
          access_token: "fixture",
          token_type: "bearer",
          refresh_token: "fixture",
          expires_in: 3600,
          user: { id: "user" + i, email: "member" + i + "@example.test" },
        });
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
    await p.locator("input[type=email]").fill("member" + i + "@example.test");
    await p.locator("input[type=password]").fill("test-input");
    await p.locator("form button").click();
    await p
      .getByText(i ? "Aylık harcama" : "Monthly spending", { exact: true })
      .waitFor();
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
    await p.close();
  }
  console.log(
    "Next.js browser contract passed with simulated Auth and PostgREST",
  );
} finally {
  await browser.close();
}
