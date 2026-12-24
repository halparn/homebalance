# Decisions

- Use a mobile-first PWA to avoid store distribution.
- Support Turkish and English with a per-device language preference. Keep code, documentation and agent instructions in English.
- Use Next.js, Vercel and Supabase in production to avoid managing a server or persistent disk. Keep React components and financial calculations shared with the local Vite and SQLite build.
- Use Supabase Auth and two explicit member UUIDs in production. Keep local access keys separate.
- Use in-app reminders and confirmation for recurring bills. No background worker, push subscription, analytics tracker or paid service is needed.
- Keep money and labor independent. Store money in kuruş and labor in active minutes with quarter-step multipliers.

## Release branches

GitHub rebase merges assign new commit IDs. Long-lived dev and master branches can contain identical files while their common ancestor still predates earlier releases. A direct PR between them can therefore replay released changes. Each release uses a fresh branch based on master and a reviewed comparison of file contents. See the [release procedure](../CONTRIBUTING.md#release-pull-requests).

## Why one versioned household document?

**Context.** Two members edit a shared history. Completing a task creates a ledger entry and advances its schedule together. Restoring a backup also replaces several collections at once.

**Choice.** Both storage modes accept a new household snapshot only if the previous version still matches. A successful update advances the version. The [local server](../server.js) and [managed client](../app/supabase.ts) return a conflict when another device has already saved.

**Trade-off.** Unrelated edits can conflict and the whole snapshot travels on writes. A separate receipt store keeps file contents out of normal reads. Cloud uploads can outlive a rejected write because storage and database updates are separate.

**Revisit when** concurrent edits regularly need retries or snapshot transfer time affects mobile use. Measure conflict frequency and payload sizes using synthetic workloads before splitting collections. Preserve the one-occurrence rule for [scheduled work](PROJECT.md#labor-and-scheduling).

## Monthly fixed expenses

Store effective months and amounts in the shared snapshot. Derive unpaid bills when a month is viewed, including months when nobody opened the app. A confirmed expense uses the bill ID and month as its unique key. This keeps historical terms available without a scheduled writer and lets either member pay. The monthly budget includes unpaid costs while the ledger only settles recorded payments.

## Task push delivery

The database compares assignment slots on committed household updates and creates one event per recipient device. A webhook sends only the event reference and metadata. The sender consumes the event once, so webhook replays cannot duplicate a notification. A transient delivery failure can lose the alert. The planner remains authoritative. Device subscriptions stay outside shared snapshots and exports.

## Notification preferences and timing

Keep per-member filters separate from household snapshots and device subscriptions. The database uses the authenticated actor to route changes and remembers assignment origins from observed assignments only. Hourly scheduling uses Istanbul calendar dates. Scheduled and budget events retain a device occurrence key after delivery to prevent repeats. Immediate transaction events use the accepted revision. The monthly calculation mirrors the ledger including pending fixed costs. Test both paths when changing expense rules.

## Expense classification

Store the expense type on the payment independently of its category. Infer fixed payments from their stable occurrence IDs even after a recurring plan is removed. Merge the expanded cleaning label under its legacy category key on read. This avoids rewriting partner-owned entries during upgrades. A synthetic unpaid bill contributes to the cost analysis only. It cannot change payer totals or settlement.

## Recurring expenses

Use one expense form for payments and schedules. Keep report classification independent of recurrence. Retain monthly payment identifiers and add the scheduled day for plans that can occur several times a month. This lets a confirmed amount replace exactly one estimate even if the payment date changes. Existing planner reminders stay accessible without creating additional budget commitments.

## Additional household records

Use relational home membership and entry tables for new homes. Store each expense's allocation at entry time so joining or leaving cannot change earlier balances. Keep existing household snapshots, receipt keys, ledger revisions and reminder jobs in their original storage during the transition.
