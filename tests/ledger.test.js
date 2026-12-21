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
  const rent = { name: "Rent", cat: "Kira", amount: 101, split: 50 };
  const s = reviseFixed(old, jan, "rent", rent);
  assert.equal(fixedMonth(s, "2023-12").pending, 0);
  assert.equal(fixedMonth(s, jan).pending, 101);
  assert.equal(fixedMonth(s, feb).pending, 101);
  assert.deepEqual(stats(s.rows).paid, [0, 0]);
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
