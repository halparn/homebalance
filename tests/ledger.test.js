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
