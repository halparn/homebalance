# Contributing

Start with [local setup](README.md#quick-start). Work on one change at a time. Target `dev` for development and `master` for reviewed releases. Use **Rebase and merge**. Avoid rewriting shared history.

## Commit subjects and pull request titles

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) in English. Write an imperative summary in at most 72 characters, without a final period. The scope is optional. Pick the type that describes the change.

- `feat(ledger): support custom expense splits`
- `fix(planner): preserve the original due day after February`
- `test(auth): cover access after membership removal`

Use `!` before the colon for breaking changes and document the migration in the commit body. Supported types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` and `revert`.

Run `npm run check:subject -- "fix(ledger): preserve split totals"` before creating a commit. The Verify workflow checks new subjects and PR titles. Older commits from before the policy retain their original messages.

## Before review

Run `npm run check`, `npm test` and `npm run check:secrets`. For changes to the UI, run both browser suites. Explain what you verified and what remains untested. Use synthetic data in screenshots. Do not post credentials or personal records in issues or PRs.

## Finding the right checks

Use the [verification map](docs/engineering/verification.md) to connect changed behavior to tests. The [Codex guide](docs/engineering/codex.md) shows which instructions apply when work spans multiple directories.
