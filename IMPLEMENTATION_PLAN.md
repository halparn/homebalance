# Household implementation

- [x] Review PRD, account restrictions, workspace and existing tooling.
- [x] P0 — Private two-member storage, synchronization, ledger, labor, dashboard, editing and deletion. Gate on tests before P1.
- [x] P1 — Fast entry, insights, rewards, responsive controls, backups.
- [x] P2 — Scheduling, rotation, monthly review, motion, budgets and reminders.
- [x] Release — Verify mobile and cross-session flows, production build and operating instructions. No live deployment.

P0 verification: three Node tests, production build and two isolated mobile Chrome contexts passed. No real accounts or fixtures in production storage.

P1 and P2 verification: exercised quick-entry data, reward recomputation, recurrence intervals, rotation, monthly clamping, completion deduplication, the review carousel, mobile navigation and the JSON download/restore path. In-app reminders update while connected. Repeating payments require confirmation.

## Release evidence

- Seven Node tests passed, covering integer finance, splits, transfers, weighted work, authentication, conflicting writes, database restart, receipts, restoration, task recurrence and rewards.
- Chrome automation passed in two isolated sessions. It covered mobile entry, edit and delete, visibility from the second session, five-tab layout, profile changes, quick logging, task completion, review navigation, JSON export and successful restore. Light mobile and dark desktop layouts were inspected.
- The production build and Docker image compiled. A network-isolated container started the production process twice with the same fresh volume. The second member read a value saved by the first after restart.
- No real iPhone, live TLS endpoint, OS share sheet, background push or hosted backup was tested. Phone installation and live cross-device verification remain deployment checks.

## Managed hosting revision

- [x] Review account access, privacy requirements and free-tier constraints.
- [x] Next.js production build, two Supabase identities, private database and storage.
- [x] Test access controls, cloud interface and local regression suite.
- [ ] Provision and publish only after account connection and explicit release approval.

The Next.js production build passed. The Chrome cloud contract test used simulated Auth and PostgREST endpoints in two sessions. An isolated PostgreSQL cluster with stand-in Auth and Storage tables verified RLS for two members and a nonmember. All seven original Node tests and the local mobile suite passed. Live authentication, remote bucket operations, migration of real records and hosted access remain unverified.

## Language support

- Added Turkish and English controls on sign-in and Profile, with per-browser persistence. Both languages use TRY and the Istanbul calendar.
- Local mobile tests cover switching languages, persistence across reloads, independent browser settings, translated built-in choices and unchanged stored identifiers.
