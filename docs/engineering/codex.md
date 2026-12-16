# Working with Codex

The [root instructions](../../AGENTS.md) define shared constraints. Directory instructions cover decisions specific to a code path. Skills describe repeatable tasks that cross those boundaries. The [verification map](verification.md) lists the tests and their limits.

## Find the applicable rules

| Path                                           | Responsibility                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| [AGENTS.md](../../AGENTS.md)                   | Account isolation, publication approval, repository workflow and language |
| [src/AGENTS.md](../../src/AGENTS.md)           | Ledger arithmetic, recurrence, localization and rendering                 |
| [app/AGENTS.md](../../app/AGENTS.md)           | Managed client, public configuration and version conflicts                |
| [supabase/AGENTS.md](../../supabase/AGENTS.md) | Membership, migrations and receipt policies                               |

When starting at the repository root, open the instructions for each directory you will change. A receipt change can span the managed client and the database. Consult both before editing.

## Choose a skill

Start a Codex session in the repository and use the skill name in a request. Each example uses synthetic data and can be reviewed without accessing a real account.

### Product workflows

| Skill                                                      | Example request                                                                                          | Evidence                                                                    |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [Ledger](../../.agents/skills/homebalance-ledger/SKILL.md) | Use `$homebalance-ledger` to check how a 101-kuruş shared charge settles when member 1 pays.             | Per-member dues and a zero balance after one transfer                       |
| [Access](../../.agents/skills/homebalance-access/SKILL.md) | Use `$homebalance-access` to review a receipt replacement when another device saves first.               | Member access, rejected stale write and outstanding storage checks          |
| [Mobile](../../.agents/skills/homebalance-mobile/SKILL.md) | Use `$homebalance-mobile` to verify that a Turkish grocery entry displays correctly on an English phone. | Localized label and amount, stable category key and independent preferences |

### Development workflows

These skills are scoped to this repository. Choose the one that matches the requested outcome. For example, use `$code-review` to assess a change and `$test-engineer` to turn a finding into a regression test. Invoking a skill does not authorize remote actions.

| Skill                                                                    | Example request                                                                                  | Evidence                             |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------ |
| [Code Review](../../.agents/skills/code-review/SKILL.md)                 | Use `$code-review` to review the current changes for duplicate task completion and stale writes. | Findings with reproduction steps     |
| [Feature Development](../../.agents/skills/feature-development/SKILL.md) | Use `$feature-development` to add a category filter to the expense list.                         | Working flow and acceptance checks   |
| [Test Engineer](../../.agents/skills/test-engineer/SKILL.md)             | Use `$test-engineer` to test a missed monthly task across February.                              | A repeatable regression test         |
| [UI Designer](../../.agents/skills/ui-designer/SKILL.md)                 | Use `$ui-designer` to improve the quick log layout for long activity names.                      | Before and after observations        |
| [Pull Request](../../.agents/skills/pull-request/SKILL.md)               | Use `$pull-request` to draft a dev to master PR without publishing it.                           | Checked title and review notes       |
| [Release Manager](../../.agents/skills/release-manager/SKILL.md)         | Use `$release-manager` to assess release readiness without deploying.                            | Readiness decision and rollback plan |

## Keep changes traceable

For a behavior change, update the relevant product rule and regression test together. Add a [decision](../DECISIONS.md) when the change introduces a lasting trade-off. Link the affected behavior and verification in the [pull request](../../.github/pull_request_template.md). A wording fix only needs the relevant checks.

Run `node --test tests/guidance.test.js` after moving documentation or adding a skill. It checks relative file links and skill discovery metadata. Exercise the example separately to verify actual behavior.
