# Verification map

Run commands from the project root after `npm ci`. Each row connects a user-visible behavior to a source file and executable evidence. The [Verify workflow](../../.github/workflows/verify.yml) runs Node tests, browser checks and an isolated database harness.

| Behavior                                                                     | Code                                                                | Evidence                                                           | Run                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------ |
| A transfer clears the balance without changing spending                      | [Ledger](../../src/model.js)                                        | [All integer splits with either payer](../../tests/ledger.test.js) | `node --test tests/ledger.test.js`   |
| Personal activity and waiting time do not earn shared points                 | [Scoring](../../src/model.js)                                       | [Core cases](../../tests/core.test.js)                             | `node --test tests/core.test.js`     |
| Month-end rotation preserves the original day and prevents double completion | [Planner](../../src/planner.jsx) and [schedule](../../src/model.js) | [Recurrence cases](../../tests/features.test.js)                   | `node --test tests/features.test.js` |
| Editing history recalculates streaks and awards                              | [Rewards](../../src/rewards.js)                                     | [Recomputation cases](../../tests/features.test.js)                | `node --test tests/features.test.js` |
| Local writes reject stale versions and receipt backups survive a restore     | [SQLite server](../../server.js)                                    | [Two-session tests](../../tests/core.test.js)                      | `node --test tests/core.test.js`     |
| An unrelated user cannot read the ledger or upload receipts                  | [Access policies](../../supabase/migrations/001_household.sql)      | [Temporary PostgreSQL cluster](../../tests/policies.sh)            | `sh tests/policies.sh`               |
| Two sessions share records while keeping language preferences separate       | [Shared UI](../../src/main.jsx)                                     | [Mobile Chrome flows](../../tests/mobile.js)                       | `npm run test:mobile`                |
| Decimal input round-trips across Turkish and English clients                 | [Managed adapter](../../app/supabase.ts)                            | [Simulated HTTP responses](../../tests/cloud.js)                   | `npm run test:cloud`                 |

## Limits of the evidence

The browser suites use Chrome emulation. The database harness uses real PostgreSQL with substitute Auth and Storage tables. The managed browser suite intercepts requests and replaces the local export with a fixture build. Rebuild with the intended environment before an approved release.

Record real-device installation, actual sign-in, receipt access and restore checks separately in private release notes. Keep private household data out of test reports.
