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
  await page.screenshot({
    path: tmpdir() + "/hb-work.png",
    animations: "disabled",
  });
  await field("minutes").fill("45");
  await field("factor").selectOption("1.5");
  await field("wait").fill("15");
  await click("Planla");
  await field("repeat").selectOption("2");
  await click("Yaptım");
  await page
    .locator("dialog output")
    .filter({ hasText: "67,5 puan" })
    .waitFor();
  assert.equal(await field("wait").inputValue(), "15");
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
  await page
    .locator(".home-share-card.labor-share .share-labels")
    .first()
    .filter({ hasText: "45 min · 100%" })
    .waitFor();
  await page
    .locator(".labor-groups .share-labels")
    .filter({ hasText: "45 min · 100%" })
    .waitFor();
  await page
    .locator(".expense-bars .share-labels")
    .filter({ hasText: "125.50 · 100%" })
    .waitFor();
  await page.screenshot({
    path: tmpdir() + "/hb-home-shares.png",
    animations: "disabled",
  });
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
  await click("Chores");
  await click("View chore insights");
  await page
    .locator(".labor-totals")
    .filter({ hasText: "67.5 points" })
    .waitFor();
  await page.locator(".labor-totals").filter({ hasText: "15 min" }).waitFor();
  await click("Mental");
  assert.equal(await page.locator(".labor-groups details").count(), 0);
  await click("Physical");
  assert.equal(await page.locator(".labor-trend button").count(), 6);
  await page.locator(".labor-trend button").first().click();
  await page.locator(".labor-totals").filter({ hasText: "0 chores" }).waitFor();
  await page.locator(".labor-trend button").last().click();
  const periodLabel = page.locator(".period-label");
  const current = await periodLabel.innerText();
  await click("Previous period");
  const previous = await periodLabel.innerText();
  assert.notEqual(previous, current);
  await page.locator(".insight-tabs button").nth(1).click();
  assert.equal(await periodLabel.innerText(), previous);
  await page.locator(".insight-tabs button").nth(0).click();
  assert.equal(await periodLabel.innerText(), previous);
  await click("Custom range");
  const recent = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
  }).format(new Date());
  await field("start").fill(recent);
  await field("end").fill(recent);
  await click("Apply");
  await page.locator(".insight-tabs button").nth(1).click();
  await page
    .locator(".money-summary h1")
    .filter({ hasText: "125.50" })
    .waitFor();
  await page.locator(".insight-tabs button").nth(2).click();
  await page
    .locator(".labor-totals")
    .filter({ hasText: "67.5 points" })
    .waitFor();
  await click("Monthly");
  await click("Day");
  await page.locator(".labor-groups summary").first().click();
  await page.locator(".labor-groups .history").first().click();
  assert.equal(await field("minutes").inputValue(), "45");
  await click("Close");
  await click("Home");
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
  await field("job").selectOption("Fatura takibi");
  await field("minutes").fill("17");
  await field("factor").selectOption("1.25");
  await click("Görevi kaydet");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("Ev İşleri");
  await click("Bana atananlar");
  await page.locator(".task-overview").filter({ hasText: "17 dk" }).waitFor();
  await click("Tamamla");
  await page.getByText(/Son: /).first().waitFor();
  await click("Ana Sayfa");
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
  await click("Ev İşi Ekle");
  await click("Planla");
  await page.screenshot({
    path: tmpdir() + "/plan-dark.png",
    animations: "disabled",
  });
  await click("Kapat");
  await page.locator(".quick button").first().click();
  await page.locator(".history").nth(2).waitFor();
  await other.reload();
  const tapOther = (name) =>
    other.getByRole("button", { name, exact: true }).first().click();
  await tapOther("Harcamalar");
  await tapOther("Harcama Ekle");
  await other.locator("dialog input[name=amount]").fill("42,25");
  await other.locator("dialog select[name=cat]").selectOption("Kira");
  await tapOther("Düzenli");
  assert.equal(
    await other.locator("dialog input[name=amount]").inputValue(),
    "42,25",
  );
  assert.equal(
    await other.locator("dialog select[name=cat]").inputValue(),
    "Kira",
  );
  assert.equal(await other.locator("dialog [name=repeat]").count(), 0);
  await other
    .locator("dialog input[name=name]")
    .fill("Household subscription with a long name");
  await other.locator("dialog input[name=dueDay]").fill("31");
  await tapOther("Tek seferlik");
  await tapOther("Düzenli");
  assert.equal(
    await other.locator("dialog input[name=dueDay]").inputValue(),
    "31",
  );
  await other.locator(".entry-body").evaluate((el) => (el.scrollTop = 0));
  await other.screenshot({
    animations: "disabled",
    path: tmpdir() + "/recurring-form.png",
  });
  await tapOther("Planı kaydet");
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
  assert.equal(await field("dueDay").inputValue(), "31");
  assert.equal(await field("amount").inputValue(), "42.25");
  await field("amount").fill("42.25");
  await click("Save plan");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("I paid");
  await click("Record payment");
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
  await click("Remove recurring expense");
  await page.locator(".fixed-bill").waitFor({ state: "hidden" });
  await click("Home");
  await page.locator(".hero h1").filter({ hasText: "42.25" }).waitFor();
  await click("Add expense");
  await page.screenshot({
    animations: "disabled",
    path: tmpdir() + "/single-form.png",
  });
  await page.locator("dialog summary").first().click();
  await page.getByLabel("Search categories").fill("fuel");
  await page.locator(".quick-cats button").first().click();
  assert.equal(await field("cat").inputValue(), "Akaryakıt");
  await page.locator("dialog .report-type summary").click();
  await field("expenseKind").selectOption("periodic");
  await field("amount").fill("75.25");
  await click("Save");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await click("Insights");
  await page.locator(".insight-tabs button").nth(1).click();
  await page
    .locator(".money-summary h1")
    .filter({ hasText: "117.50" })
    .waitFor();
  await page
    .locator(".expense-bars")
    .getByText("Periodic", { exact: true })
    .click();
  assert.equal(await page.locator(".category-row").count(), 1);
  await page.locator(".category-row").first().click();
  await page.getByText("Last 6 months").waitFor();
  await page.locator("dialog .history").click();
  assert.equal(await field("expenseKind").inputValue(), "periodic");
  await click("Close");
  await click("12 months");
  assert.equal(await page.locator(".columns button").count(), 12);
  await page
    .locator(".finance article")
    .filter({ has: page.locator(".columns") })
    .getByRole("button", { name: "Yearly", exact: true })
    .click();
  assert.equal(await page.locator(".columns button").count(), 3);
  await click("6 months");
  await click("Set a limit");
  await field("cat").selectOption("Akaryakıt");
  await field("limit").fill("80");
  await click("Save");
  await page.locator(".limit-row").filter({ hasText: "Fuel" }).waitFor();
  await page.locator(".spend-days button:enabled").first().click();
  await page.locator("dialog .history").first().waitFor();
  await click("Close");
  await page
    .locator(".finance")
    .screenshot({ path: tmpdir() + "/hb-finance.png" });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await other.reload();
  await tapOther("Harcama Ekle");
  const category = other.locator("dialog select[name=cat]");
  await category.selectOption("Temizlik ürünleri");
  assert.equal(
    await category.locator("option:checked").innerText(),
    "Temizlik ve Temizlik ürünleri",
  );
  await other.locator("dialog input[name=amount]").fill("42,25");
  await tapOther("Kaydet");
  await other.locator("dialog").waitFor({ state: "hidden" });
  await tapOther("İstatistikler");
  await other.locator(".insight-tabs button").nth(1).click();
  await other
    .locator(".category-row")
    .filter({ hasText: "Temizlik ve Temizlik ürünleri" })
    .waitFor();
  await other.locator(".limit-row").filter({ hasText: "Akaryakıt" }).waitFor();
  const widths = await other
    .locator(".category-row .bar i")
    .evaluateAll((nodes) => nodes.map((n) => parseFloat(n.style.width)));
  assert.ok(Math.abs(widths.reduce((a, b) => a + b, 0) - 100) < 0.01);
  assert.ok(
    await other.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await other
    .locator(".finance")
    .screenshot({ path: tmpdir() + "/hb-finance-tr.png" });
  await other.locator(".insight-tabs button").nth(2).click();
  await tapOther("Zihinsel");
  await other
    .locator(".labor-totals")
    .filter({ hasText: "21,25 puan" })
    .waitFor();
  await other.locator(".labor-groups summary").first().click();
  await other
    .locator(".labor-groups")
    .screenshot({ path: tmpdir() + "/work-report.png" });
  assert.ok(
    await other.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await other.setViewportSize({ width: 1280, height: 900 });
  await other
    .locator(".labor-summary")
    .locator("..")
    .screenshot({ path: tmpdir() + "/work-wide.png" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: tmpdir() + "/house-wide.png" });
  assert.deepEqual(errors, []);
  console.log("Mobile flows passed");
} finally {
  await browser?.close();
  server.close();
}
