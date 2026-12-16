---
name: homebalance-ledger
description: Trace or change Homebalance expense allocation, settlements and reported balances. Use for rounding, transfers or incorrect totals. For display-only currency formatting use the mobile skill.
---

# Reconcile a balance

Read the [finance rules](../../../docs/PROJECT.md#finance) and [source conventions](../../../src/AGENTS.md). Run commands from the repository root.

1. Reconstruct the smallest synthetic ledger that reproduces the issue. Record the selected month, opening balance, payer, amount in kuruş and first member's percentage. Distinguish a period balance from the cumulative figure.
2. Trace the input through `cents`, `validate` and `stats` in [model.js](../../../src/model.js). Check the consumer in [the dashboard](../../../src/main.jsx) or [insights](../../../src/extra.jsx) before changing arithmetic.
3. Use the 101-kuruş control case. With a 50% share and member 0 paying, the dues are 51 and 50. A transfer of 50 from member 1 must clear the balance while total spending remains 101.
4. Add the failing case to [ledger tests](../../../tests/ledger.test.js) when fixing a defect. Run `node --test tests/ledger.test.js`. For changes in persisted fields, also run `npm test` and check backup compatibility.

Report expected and actual dues, transfer direction, remaining credit and the tests run. Keep household records out of examples.
