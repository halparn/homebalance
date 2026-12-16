---
name: test-engineer
description: Design, add or repair automated Homebalance tests when asked about coverage, regressions, flaky behavior or missing edge cases.
---

# Turn a risk into a test

Write the failure condition first. Prefer the lowest layer that can observe the outcome. Use [existing evidence](../../../docs/engineering/verification.md) to avoid redundant tests.

- For calculations, use independent expected values. For recurrence, check the next date, rotation and row count after a retry. Use explicit calendar dates or a fixed clock.
- For storage, create a temporary data directory and random test identities. Check the second session after a failed write. For SQL permissions use [the disposable PostgreSQL harness](../../../tests/policies.sh).
- For browser behavior use role or label selectors and wait for an observable state. Keep external requests simulated in [the managed suite](../../../tests/cloud.js).

Run the focused case first. When fixing a bug, confirm the original failure where practical, then rerun the affected suite. For intermittent failures repeat the scenario and report counts. Do not weaken assertions to hide failures. State which environments remain untested.
