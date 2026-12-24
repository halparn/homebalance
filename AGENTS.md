# Primary rule

Never use this computer's Git or GitHub accounts, even to check authentication or access. Do not use the local Git identity, GitHub CLI sessions, stored tokens, or SSH keys.

Use GitHub only through a separate connection explicitly authorized by the user. Never fall back to a local account.

## Language

- Keep chat replies concise and in Turkish.
- Write all project content in English, including code identifiers, comments, documentation, agent instructions, skills, technical errors, tests, and commit messages.
- Follow the product localization requirement for all user-facing text. Support Turkish (default) and English. Preserve TRY and Europe/Istanbul in both languages.

## Choose the relevant context

Read the [product rule](docs/PROJECT.md) for the change. Before editing a subtree, open its local instructions for [shared UI and calculations](src/AGENTS.md), [managed client](app/AGENTS.md) or [database and storage](supabase/AGENTS.md). Apply all relevant paths for cross-cutting changes.

Use the [skill guide](docs/engineering/codex.md) to select project-specific development workflows, ledger reconciliation, access reviews and bilingual mobile checks. Consult the [verification map](docs/engineering/verification.md) for the smallest relevant test. Keep general project decisions in [the decision record](docs/DECISIONS.md).

## Workflow

- Read the relevant files first. Make small, reversible decisions independently. Ask when ambiguity would materially affect the outcome.
- Choose the simplest solution that meets the request. Avoid unnecessary dependencies, abstractions, and unrelated changes. Preserve the user's work.
- Design for phones first. Check changed flows at mobile screen sizes.

## Privacy and releases

- Keep passwords and secret keys out of source code, client applications, and logs. Restrict shared data to authorized users at the server or database level.
- Obtain explicit user authorization before pushing to GitHub, deploying to production, starting paid services, or risking data loss. Do not ask again for authorization already granted.
- Treat both branches as public. Never commit credentials, local settings, database dumps, private keys or real member data. Use private environment variables or provider secret stores. Only the Supabase project URL and client publishable key may be exposed as public build settings.
- Before any push run `npm run check:secrets` and review the exact outgoing file list. Never upload ignored files through the GitHub connector. Stop on any match and report only its location.

## Delivery

- Run relevant existing tests and verify the affected flow. Check the build when feasible after application code changes.
- Summarize what changed, what you verified, and anything you could not verify.

Run `npm run check` after edits. Track milestones locally in `IMPLEMENTATION_PLAN.md`. Keep it out of Git and public uploads.

## Repository

Use the separately authorized GitHub connection for `halparn/homebalance`. Send development changes to `dev`. Reserve `master` for approved releases. Do not enable automatic Supabase deployments for development pushes.

Never open a PR directly from dev to master. For each approved release, start a fresh release/* branch at current master and carry only the approved changes from dev. Follow the [release procedure](CONTRIBUTING.md#release-pull-requests).

Use rebase for branch synchronization and GitHub's **Rebase and merge** for approved pull requests. Do not substitute squash or merge commits. If rebase is blocked, report the conflict before changing strategy. Never force-push shared history without explicit approval.

Use Conventional Commits for all new commits and PR titles. Follow [CONTRIBUTING.md](CONTRIBUTING.md) and check each proposed subject with `npm run check:subject -- "<subject>"` before using the GitHub connector. Keep changes focused. Document material design decisions, show verified behavior with synthetic examples and keep the README accurate.
