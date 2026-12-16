# Homebalance handbook

Start with a user action, follow it to the implementation, then check the evidence. [The verification map](engineering/verification.md) connects each behavior to its code and tests.

| Question                                          | Where to look                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| What counts toward a shared balance or score?     | [Product guide](PROJECT.md)                                                              |
| How do local and managed storage differ?          | [Architecture](ARCHITECTURE.md)                                                          |
| Why were these choices made?                      | [Decisions](DECISIONS.md)                                                                |
| Which rules and skills apply to my change?        | [Working with Codex](engineering/codex.md)                                               |
| Which checks cover the change?                    | [Verification map](engineering/verification.md)                                          |
| What has been verified and what is still pending? | [Verification scope and limitations](engineering/verification.md#limits-of-the-evidence) |
| How do I publish or restore a household?          | [Operations](OPERATIONS.md)                                                              |
| How do I propose a change?                        | [Contributing](../CONTRIBUTING.md)                                                       |

## A worked example

A member pays ₺1.01 for a shared item. The default split gives the first member 51 kuruş of responsibility and the second 50. If the first member paid, the other owes 50. A 50-kuruş transfer clears the balance. Spending remains ₺1.01.

Follow this case from [the finance rule](PROJECT.md#finance) through [the calculation](../src/model.js) and [the settlement test](../tests/ledger.test.js). The [ledger skill](../.agents/skills/homebalance-ledger/SKILL.md) uses the same example to distinguish a rounding error from a reporting-period mismatch.
