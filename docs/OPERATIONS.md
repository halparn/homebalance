# Operations

## Branches and deployment

Use `dev` for development. Follow the [release procedure](../CONTRIBUTING.md#release-pull-requests) for each production PR. The repository configuration disables Vercel Git deployments for `dev`. Set Vercel's production branch to `master` when connecting the project. Keep Supabase automatic branching and automatic production deployments disabled. Apply reviewed migrations separately during approved releases. A push to `dev` should never change the production database.

## Alesio production domain

After the approved release reaches Ready on Vercel, open https://alesio.app/about, https://alesio.app/privacy and https://alesio.app/terms while signed out. Verify HTTPS and the redirect from www.alesio.app to alesio.app.

- In Supabase Auth URL Configuration, set the Site URL to `https://alesio.app`. The Google sign-in handler passes `window.location.origin` as `redirectTo`, so allow the exact production origin `https://alesio.app` (the browser returns to the root). Keep a previously approved old origin only while existing clients need it.
- In Google Auth Platform, confirm the JavaScript origin `https://alesio.app` where required and retain the project's existing Supabase callback URI ending in `/auth/v1/callback`. Confirm the audience and publishing status.
- Set the consent screen name to Alesio, the authorized domain to `alesio.app`, and the homepage, privacy and terms URLs to the three public pages above. Keep the Search Console DNS verification record. Retry Google branding verification after the release propagates.
- Check rejection of an unapproved signup, approved account access, isolation between homes and existing balances. Sessions, PWA installation and notification permission are origin-specific. Existing members may need to sign in, install the app and enable notifications again.

This release requires no database migrations. To roll back, revert the branding commit and redeploy the previous application.

## Credential handling

Keep all credential values out of version control. Use provider secrets for privileged operations. Never use a public environment variable for an administrative key, database connection string, password or personal token. Only the Supabase project URL and publishable client key belong in the public build. The browser can read both. User authentication and database policies control data access.

Use separate random `KEY_A` and `KEY_B` environment variables for the optional local server. Do not share keys in issues, pull requests or logs. Before publishing run `npm run check:secrets` in the full checkout. It inspects files, the index and local history for private paths, common credential patterns and known local application keys. It is a heuristic. Review changes manually as well. If a secret is ever published, revoke or rotate it immediately.

## Managed production target

Next.js exports the mobile app for Vercel. Supabase provides Auth, PostgreSQL and private Storage. Production needs no Docker server. The previous local app is retained for offline development and migration. These environments are independent.

### Operator checklist

1. Use a dedicated free Supabase project. Disable public signup and anonymous sign-ins. Apply [the initial schema](../supabase/migrations/001_household.sql) and [member ownership](../supabase/migrations/002_member_ownership.sql) in order on a new project. Existing installations apply only the missing migration. Never reset an existing database during a release.
2. Create the two email/password accounts in Auth. Bind the two verified user IDs in the administrative SQL console using the statement below. Neither account can grant membership. Replace the placeholders with UUIDs.

```sql
insert into public.household_members(user_id,slot)
values ('<first-user-uuid>',0), ('<second-user-uuid>',1);
```

3. Configure the Vercel project with the Next.js preset, Node 24 and the default build command. Provide only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (starting with `sb_publishable_`). No database password, service role or personal token belongs in the frontend. Deploy from the project root. Do not upload local data or environment files. Use a separate Supabase project for any preview that needs test data.
4. After release, verify the URL from two phones. Each person uses their own email and password. In Safari use Share and Add to Home Screen. Complete any imports before entering new records. Verify counts and a sample receipt. An import replaces the signed-in member’s profile and entries plus shared settings and plans. The other member’s records and profile stay intact. To restore both sets of records, each member imports the same backup with the original slot mapping. Auth membership stays unchanged.

Run `npm run build` to export to `out/`. A local build without configuration displays a setup message. `npm run test:cloud` builds with fake settings and runs Chrome against simulated HTTP responses. Rebuild with real settings before publishing. Run `sh tests/policies.sh` with PostgreSQL tools to test policies in a temporary cluster.

The free tiers have quotas. Inactive free databases may pause. Export backups regularly and protect the files. Uploaded attachments from failed writes can remain in private Storage. Review unreferenced files before reclaiming space.

## Data and recovery

The local database lives at `data/home.sqlite`. Managed production keeps records in Supabase and uses a private bucket for receipts. Data does not automatically transfer between installations. Use the profile JSON download to migrate. The JSON includes profiles, records, tasks, preferences and receipts. It excludes access keys and sessions. CSV is for reporting only.

Download a JSON backup before each upgrade or restore. Keep encrypted copies off the server and enable volume snapshots if available. To restore, select the JSON file under the profile data controls, verify the count and confirm replacement. Test this on a separate instance first. A running WAL database may also need its sidecar files. Use the logical export or a consistent SQLite backup instead of copying the main database alone.

Both modes accept JPEG, PNG, WebP and PDF attachments up to 2 MB each. The local server limits the household to 50,000 ledger entries and approximately 120 million serialized characters including base64 attachments. Keep files small and export regularly. The backup is held in memory during import and export.

## Local container

To verify the optional local container in isolation:

```sh
docker build -t household:local-check .
docker run --rm -i --network none household:local-check node --input-type=commonjs < tests/container.cjs
```

## Task assignment push

For an approved managed release, apply [003_task_push.sql](../supabase/migrations/003_task_push.sql) after member ownership. The local SQLite app keeps its in-app bell. Push requires HTTPS and a supported browser.

1. Apply [004_push_delivery.sql](../supabase/migrations/004_push_delivery.sql) and [005_event_authorization.sql](../supabase/migrations/005_event_authorization.sql) on a Supabase project with Vault. It enables pg_net and adds a trigger that sends the event ID after commit. Keep Vault and the private schema restricted to administrators. Treat the provider HTTP queue as observable. Send only the event ID and a single-use token.
2. Deploy [task-push](../supabase/functions/task-push/index.ts) using [the function configuration](../supabase/config.toml). The function uses the platform-provided Supabase URL and service role key. Its first GET generates the VAPID pair and stores it in Vault through a service-only RPC. Keep the Vault entry stable across releases.
3. Call GET on the project's `/functions/v1/task-push` URL to initialize delivery. Verify that only the public key is returned. POST consumes the matching event ID and single-use token together. Do not add a second webhook.
4. Verify the function and webhook with synthetic members before enabling the managed client. Open Profile on the recipient device and enable task notifications. On iOS 16.4 or newer launch from the Home Screen. Close the app and assign a chore from the other account. Check for one generic notification, tap through to the task and confirm that disabling notifications stops delivery. Check self-assignment, rotation, a denied permission request and sign-out.
5. Inspect webhook response status and event age when troubleshooting. Events are consumed before sending. A failed send has no automatic retry. Expired subscriptions returning 404 or 410 are removed. An event older than an hour is discarded on invocation. Keep the in-app planner available during outages. To pause delivery disable the webhook and the assignment trigger together. Preserve device rows and household data.

For richer notifications, update the worker and Edge Function before applying [006_notifications.sql](../supabase/migrations/006_notifications.sql). Existing subscriptions should refresh their worker before receiving new event types. The migration enables pg_cron and schedules one hourly job named `household-reminders`. Check job history and confirm the Istanbul schedule with synthetic devices. The local SQL harness calls the function with fixed timestamps and skips extension installation and job registration. Pause the job and dispatch trigger before reverting to the assignment-only sender. Preserve subscription and preference records.

Apply [007_category_limits.sql](../supabase/migrations/007_category_limits.sql) after 006 for category alerts. It updates the existing hourly job to check fixed category commitments at the start of each month. The existing budget notification preference applies. The category analysis itself works without push. Verify category limits on two devices and check the budget notification opens Insights. To pause category alerts, disable the category trigger and restore the 006 job command without discarding limits.

Run `deno check index.ts delivery_test.ts` and `deno test --allow-env delivery_test.ts` inside `supabase/functions/task-push` to exercise request generation without sending to a device.

## Recurring expenses

Apply [008_recurring_expenses.sql](../supabase/migrations/008_recurring_expenses.sql) after 007 before enabling the unified form. Verify the updated notification worker and sender with a dated recurring estimate. Check both overall and category limits before and after confirmation. Test a one-day reminder across a month boundary and confirm that paid occurrences are skipped.

## Approved Google accounts and shared homes

Apply [access requests](../supabase/migrations/20261223161627_access_requests.sql) before [shared homes](../supabase/migrations/20261223162325_shared_homes.sql) in a test project first. Configure the Before User Created hook before enabling signups and Google in Auth. Test an unapproved Google account, then set its request to approved in the private schema and retry. Verify that the account sees its own home only after creating or joining it. Confirm that authenticated clients can read the new public home tables under RLS and call the home RPCs. Keep the private schema outside the Data API.

If the original installation has two members, compare the original balances to HomeBalance under My homes before inviting a third member. Original ledger edits flow into the group ledger. Group entries are visible under My homes. The original dashboard continues to manage its own recurring bills, rewards and device alerts. Check a private receipt upload and download with two accounts in the same home and repeat the download after removing the second account.
