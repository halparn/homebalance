import { chromium } from "playwright";
import { initial, validate, schedule } from "../src/model.js";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

// Use an isolated static build. No connection to either household data store.
const state = initial();
state.people[0].name = "Alex";
state.people[1].name = "Maya";
const dates = [
  "2025-07-03",
  "2025-07-07",
  "2025-07-11",
  "2025-07-15",
  "2025-07-19",
  "2025-07-23",
];
const jobs = [
  "Yemek",
  "Süpürme",
  "Bulaşık",
  "Yemek planlama",
  "Banyo",
  "Market",
];
for (const [i, date] of dates.entries()) {
  const base = { date, note: "", personal: false, who: i % 2 };
  state.rows.push({
    ...base,
    id: "payment" + i,
    type: "expense",
    split: 50,
    cat: [
      "Kira",
      "Market",
      "İnternet",
      "Market",
      "Evcil hayvan",
      "Dışarıda yemek",
    ][i],
    expenseKind: [
      "fixed",
      "variable",
      "fixed",
      "variable",
      "periodic",
      "variable",
    ][i],
    amount: [6000, 2380, 720, 1550, 760, 1070][i] * 100,
  });
  state.rows.push({
    ...base,
    ...state.jobs.find((j) => j.name === jobs[i]),
    id: "work" + i,
    type: "work",
    wait: 0,
    minutes: [45, 30, 25, 40, 50, 30][i],
  });
}
state.tasks = state.rows
  .filter((r) => r.type === "work")
  .slice(0, 3)
  .map((r, i) =>
    schedule(
      { ...r, id: "task" + i, date: "2025-07-" + (24 + i) },
      i === 0 ? 1 : 2,
      true,
    ),
  );
validate(state);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await page.clock.setFixedTime(new Date("2025-07-24T10:00:00Z"));
  await page.addInitScript(() =>
    localStorage.setItem("household.language", "en"),
  );
  await page.route("**/*", async (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname !== "demo.test") return route.abort();
    if (pathname === "/api/home")
      return route.fulfill({ json: { who: 0, state, version: 1 } });
    const path = pathname === "/" ? "/index.html" : pathname;
    const contentType = {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".woff2": "font/woff2",
    }[extname(path)];
    if (!contentType) return route.abort();
    return route.fulfill({ body: await readFile("dist" + path), contentType });
  });
  await page.goto("https://demo.test/");
  await page.getByText("Monthly spending", { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const capture = async (name) =>
    (!process.argv[2] || process.argv[2] === name) &&
    page.screenshot({
      path: "docs/images/" + name + ".png",
      animations: "disabled",
    });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await capture("dashboard");
  await click("Chores");
  await capture("chores");
  await click("Profile");
  await click("Dark theme");
  await click("Insights");
  await page.locator(".insight-tabs button").nth(1).click();
  await page
    .locator(".expense-bars")
    .first()
    .evaluate((node) => window.scrollTo(0, node.offsetTop - 12));
  await page.mouse.move(1, 1);
  await capture("insights");
} finally {
  await browser.close();
}
