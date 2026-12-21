import { chromium } from "playwright";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { app } from "../server.js";
import assert from "node:assert/strict";
const keys = [randomUUID(), randomUUID()];
const port = 33000 + Math.floor(Math.random() * 12000),
  url = "http://127.0.0.1:" + port;
const server = app(mkdtempSync(tmpdir() + "/mobile-"), keys, url);
server.listen(port, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  async function login(i) {
    const page = await browser.newPage({
      viewport: { width: i ? 360 : 390, height: 840 },
      isMobile: true,
      hasTouch: true,
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    await page.goto(url);
    if (i === 0) {
      await page.getByRole("button", { name: "English" }).click();
      await page.getByLabel("Personal access key").waitFor();
      await page.reload();
      await page.getByText("Sign in", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Türkçe" }).click();
    }
    await page.locator("input[type=password]").fill(keys[i]);
    await page.locator("form button").click();
    await page.getByText("Aylık harcama", { exact: true }).waitFor();
    return page;
  }
  const page = await login(0);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const field = (name) => page.locator("dialog [name=" + name + "]");
  await click("Harcama Ekle");
  await field("amount").fill("125,50");
  await click("Kaydet");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("Ev İşi Ekle");
  await field("minutes").fill("45");
  await field("factor").selectOption("1.5");
  await click("Kaydet");
  await page.getByText("67,5 puan", { exact: true }).first().waitFor();
  const other = await login(1);
  await other.getByText("67,5 puan", { exact: true }).first().waitFor();
  await other.locator(".history").last().click();
  await other.getByText("Kayıt ayrıntıları").waitFor();
  assert.ok(await other.locator("dialog input[name=amount]").isDisabled());
  assert.equal(
    await other.getByRole("button", { name: "Sil", exact: true }).count(),
    0,
  );
  await other.getByRole("button", { name: "Kapat", exact: true }).click();
  await click("Profil");
  await click("English");
  await click("Home");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  await page.getByText("67.5 points", { exact: true }).first().waitFor();
  await click("Add expense");
  assert.equal(await field("cat").inputValue(), "Market");
  assert.equal(
    await field("cat").locator("option:checked").innerText(),
    "Groceries",
  );
  await click("Close");
  await click("Add chore");
  await page.getByText("Active (min)", { exact: true }).waitFor();
  await click("Close");
  await click("Open monthly recap");
  await click("Close");
  for (const tab of ["Expenses", "Chores", "Insights", "Profile", "Home"]) {
    await click(tab);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      tab,
    );
  }
  await page.reload();
  await page.getByText("Monthly spending", { exact: true }).waitFor();
  assert.equal(await other.locator("html").getAttribute("lang"), "tr");
  await click("Profile");
  await click("Türkçe");
  await click("Ana Sayfa");
  await page.locator(".history").last().click();
  await field("amount").fill("200");
  await click("Kaydet");
  await page
    .locator(".hero h1")
    .getByText("₺200")
    .or(page.locator(".hero h1").filter({ hasText: "200" }))
    .first()
    .waitFor();
  page.on("dialog", (d) => d.accept());
  await page.locator(".history").last().click();
  await click("Sil");
  await page.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.locator(".history").count(), 1);
  for (const n of [
    "Harcamalar",
    "Ev İşleri",
    "İstatistikler",
    "Profil",
    "Ana Sayfa",
  ]) {
    await click(n);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      n,
    );
  }
  await page.screenshot({ path: tmpdir() + "/house-ui.png" });
  await click("Görev");
  await field("repeat").selectOption("3");
  await click("Görevi kaydet");
  await click("Tamamla");
  await page.getByText(/Son: /).first().waitFor();
  await click("Ayın karnesini aç");
  await click("Sonraki");
  await page.getByText(/2\/8/).first().waitFor();
  await click("Kapat");
  await click("Profil");
  const dl = page.waitForEvent("download");
  await click("JSON yedek");
  const file = await (await dl).path();
  const restored = page.waitForResponse(
    (res) =>
      res.url().endsWith("/api/home") && res.request().method() === "POST",
  );
  await page.locator("input[type=file]").setInputFiles(file);
  assert.equal((await restored).status(), 200);
  await page.getByText("Kaydedildi", { exact: true }).first().waitFor();
  assert.equal(await page.locator('input[name="name1"]').count(), 0);
  await page.locator('input[name="name0"]').fill("Deniz");
  await click("Profili kaydet");
  await click("Koyu tema");
  await click("Ana Sayfa");
  await page.getByText(/Deniz/).first().waitFor();
  await page.locator(".quick button").first().click();
  await page.locator(".history").nth(2).waitFor();
  await other.reload();
  const tapOther = (name) =>
    other.getByRole("button", { name, exact: true }).first().click();
  await tapOther("Harcamalar");
  await tapOther("Sabit gider ekle");
  await other
    .locator("dialog input[name=name]")
    .fill("Household subscription with a long name");
  await other.locator("dialog input[name=amount]").fill("42,25");
  await tapOther("Kaydet");
  await other.locator(".fixed-bill").waitFor();
  assert.ok(
    await other.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.reload();
  await page.locator(".hero h1").filter({ hasText: "42,25" }).waitFor();
  await click("Profil");
  await click("English");
  await click("Expenses");
  await click("Edit");
  assert.equal(await field("amount").inputValue(), "42.25");
  await field("amount").fill("42.25");
  await click("Save");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("I paid");
  await page
    .locator(".fixed-bill")
    .getByText(/Paid · Deniz/)
    .waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Home");
  await page.locator(".hero h1").filter({ hasText: "42.25" }).waitFor();
  await click("Expenses");
  await click("Edit");
  await click("Remove fixed expense");
  await page.locator(".fixed-bill").waitFor({ state: "hidden" });
  await click("Home");
  await page.locator(".hero h1").filter({ hasText: "42.25" }).waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: tmpdir() + "/house-wide.png" });
  assert.deepEqual(errors, []);
  console.log("Mobile flows passed");
} finally {
  await browser?.close();
  server.close();
}
