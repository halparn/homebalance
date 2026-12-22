import test from "node:test";
import assert from "node:assert/strict";
import { stats } from "../src/model.js";

test("every whole-percent split conserves kuruş and settles in either direction", () => {
  for (const amount of [1, 2, 99, 100, 101, 123456, 99999999999]) {
    for (let split = 0; split <= 100; split++) {
      for (const who of [0, 1]) {
        const charge = {
          type: "expense",
          amount,
          who,
          split,
          cat: "Market",
          personal: false,
        };
        const before = stats([charge]);
        const first = Math.floor((amount * split + 50) / 100);
        const scenario = JSON.stringify({ amount, split, who });
        assert.deepEqual(before.due, [first, amount - first], scenario);
        assert.equal(before.net, (who === 0 ? amount : 0) - first, scenario);
        if (!before.net) continue;
        const payment = {
          type: "transfer",
          who: 1 - who,
          amount: Math.abs(before.net),
          personal: false,
        };
        const after = stats([charge, payment]);
        assert.equal(after.net, 0, scenario);
        assert.equal(after.total, amount, scenario);
        assert.deepEqual(after.due, before.due, scenario);
      }
    }
  }
});

import {
  initial,
  fixedMonth,
  reviseFixed,
  payFixed,
  validate,
} from "../src/model.js";

test("monthly costs roll forward independently of payment and preserve history", () => {
  const old = initial();
  delete old.fixed;
  validate(old);
  const jan = "2024-01",
    feb = "2024-02",
    mar = "2024-03";
  const rent = {
    dueDay: 31,
    name: "Rent",
    cat: "Kira",
    amount: 101,
    split: 50,
  };
  const s = reviseFixed(old, jan, "rent", rent);
  assert.equal(fixedMonth(s, "2023-12").pending, 0);
  assert.equal(fixedMonth(s, jan).pending, 101);
  assert.equal(fixedMonth(s, feb).pending, 101);
  assert.deepEqual(stats(s.rows).paid, [0, 0]);
  assert.equal(fixedMonth(s, feb).bills[0].dueDate, "2024-02-29");
  assert.throws(() =>
    validate(reviseFixed(s, feb, "rent", { ...rent, dueDay: 32 })),
  );
  const paid = payFixed(s, feb, "rent", 1);
  assert.equal(payFixed(paid, feb, "rent", 0), null);
  assert.equal(fixedMonth(paid, feb).pending, 0);
  assert.deepEqual(stats(paid.rows).paid, [0, 101]);
  assert.deepEqual(stats(paid.rows).due, [51, 50]);
  assert.equal(
    stats([...paid.rows, { type: "transfer", who: 0, amount: 51 }]).net,
    0,
  );
  const changed = reviseFixed(paid, feb, "rent", { ...rent, amount: 202 });
  assert.equal(fixedMonth(changed, jan).pending, 101);
  assert.equal(fixedMonth(changed, feb).bills[0].payment.amount, 101);
  assert.equal(fixedMonth(changed, mar).pending, 202);
  const stopped = reviseFixed(changed, mar, "rent");
  validate(JSON.parse(JSON.stringify(stopped)));
  assert.equal(fixedMonth(stopped, mar).bills.length, 0);
  assert.equal(fixedMonth(stopped, jan).pending, 101);
  assert.equal(stats(stopped.rows).total, 101);
  assert.throws(() => validate({ ...s, fixed: [...s.fixed, ...s.fixed] }));
  assert.throws(() =>
    validate(reviseFixed(s, feb, "rent", { ...rent, amount: 0 })),
  );
});

import { spendingMonth, spendingRange } from "../src/model.js";
test("monthly analysis keeps pending costs out of payer history and forecasts variable costs only", () => {
  const now = "2024-02-10",
    m = "2024-02";
  const base = {
    id: "groceries",
    type: "expense",
    date: now,
    who: 0,
    personal: false,
    cat: "Market",
    split: 50,
    note: "",
    amount: 1000,
  };
  const old = {
    ...initial(),
    budget: 5000,
    categories: ["Market", "Temizlik ürünleri"],
    rows: [
      base,
      { ...base, id: "repair", expenseKind: "periodic", amount: 500 },
      { ...base, id: "personal", personal: true },
      { ...base, id: "transfer", type: "transfer" },
      { ...base, id: "past", date: "2024-01-01" },
    ],
  };
  const s = reviseFixed(old, m, "rent", {
    name: "Rent",
    amount: 2000,
    split: 50,
    cat: "Kira",
  });
  validate(s);
  const report = spendingMonth(s, m, now);
  assert.equal(report.total, 3500);
  assert.equal(report.daily, 75);
  assert.equal(report.forecast, 5400);
  assert.equal(report.categories.get("Market"), 1500);
  assert.equal(report.pending, 2000);
  assert.deepEqual(stats(report.rows).paid, [1500, 0]);
  const paid = spendingMonth(payFixed(s, m, "rent", 1), m, now);
  assert.equal(paid.pending, 0);
  assert.equal(paid.total, report.total);
  assert.deepEqual(paid.totals, report.totals);
  assert.equal(spendingMonth(s, "2024-01", now).forecast, null);
  assert.throws(() => validate({ ...s, categoryLimits: { Market: -1 } }));
  assert.throws(() =>
    validate({ ...s, rows: [{ ...base, expenseKind: "other" }] }),
  );
  validate({ ...s, categoryLimits: { Market: 500 } });
});

import { spendingYears } from "../src/model.js";
test("annual comparisons use equal month spans and group cleaning aliases", () => {
  const s = initial();
  const base = {
    who: 0,
    type: "expense",
    personal: false,
    split: 50,
    amount: 100,
    cat: "Temizlik ürünleri",
    note: "",
  };
  s.rows = [
    "2022-03-01",
    "2023-02-01",
    "2023-03-01",
    "2024-02-01",
    "2024-02-02",
  ].map((date, i) => ({ ...base, id: "item" + i, date }));
  s.rows.at(-1).cat = "Temizlik ve Temizlik ürünleri";
  validate(s);
  assert.deepEqual(
    spendingYears(s, "2024-02").map((r) => r.total),
    [0, 100, 200],
  );
  assert.equal(
    spendingMonth(s, "2024-02").categories.get("Temizlik ürünleri"),
    200,
  );
  assert.equal(stats(s.rows).expenses["Temizlik ürünleri"], 500);
});

test("recurring estimates use distinct dates, replace once and retain reporting type", () => {
  const m = "2024-02";
  const plan = {
    name: "Service",
    cat: "Temizlik ürünleri",
    cadence: "biweekly",
    first: "2024-02-01",
    expenseKind: "variable",
    estimated: true,
    amount: 10000,
    split: 50,
    remind: 1,
  };
  const s = reviseFixed(initial(), m, "clean", plan);
  validate(s);
  const { bills, pending } = fixedMonth(s, m);
  assert.deepEqual(
    bills.map((b) => b.dueDate),
    ["2024-02-01", "2024-02-15", "2024-02-29"],
  );
  assert.equal(pending, 30000);
  assert.equal(fixedMonth(s, "2024-03").bills[0].dueDate, "2024-03-14");
  const paid = payFixed(s, m, bills[1].key, 1, 12345);
  validate(paid);
  assert.equal(payFixed(paid, m, bills[1].key, 0), null);
  const report = spendingMonth(paid, m, "2024-02-16");
  assert.equal(report.total, 32345);
  const dated = { ...paid, rows: [{ ...paid.rows[0], date: "2024-02-15" }] };
  const range = spendingRange(dated, "2024-02-15", "2024-03-15");
  assert.equal(range.total, 32345);
  assert.equal(range.pending, 20000);
  assert.deepEqual(stats(range.rows).paid, [0, 12345]);
  const before = spendingRange(dated, "2024-02-01", "2024-02-14");
  assert.equal(before.total, 10000);
  assert.equal(before.rows.length, 0);
  assert.equal(report.forecast, 32345);
  assert.equal(report.totals.variable, 32345);
  assert.deepEqual(stats(paid.rows).paid, [0, 12345]);
  assert.equal(fixedMonth(paid, m).pending, 20000);
  assert.equal(fixedMonth({ ...paid, rows: [] }, m).pending, 30000);
  const annual = reviseFixed(initial(), m, "tax", {
    ...plan,
    cadence: "yearly",
    first: "2024-02-29",
  });
  assert.equal(fixedMonth(annual, "2025-02").bills[0].dueDate, "2025-02-28");
  assert.equal(fixedMonth(annual, "2025-03").pending, 0);
  assert.throws(() =>
    validate(reviseFixed(initial(), m, "x", { ...plan, first: "invalid" })),
  );
});
