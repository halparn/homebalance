# Household

A Turkish and English mobile-first PWA for two people sharing one household. It tracks expenses and household labor separately. It starts with an empty ledger and two customizable profiles.

## Branches and deployment

Use `dev` for development and `master` for reviewed releases. The repository configuration disables Vercel Git deployments for `dev`. Set Vercel's production branch to `master` when connecting the project. Keep Supabase automatic branching and automatic production deployments disabled. Apply reviewed migrations separately during approved releases. A push to `dev` should never change the production database.

## Credential handling

Keep all credential values out of version control. Use provider secrets for privileged operations. Never use a public environment variable for an administrative key, database connection string, password or personal token. Only the Supabase project URL and publishable client key belong in the public build. The browser can read both. User authentication and database policies control data access.

Use separate random `KEY_A` and `KEY_B` environment variables for the optional local server. Do not share keys in issues, pull requests or logs. Before publishing run `npm run check:secrets` in the full checkout. It inspects files, the index and local history for private paths, common credential patterns and known local application keys. It is a heuristic. Review changes manually as well. If a secret is ever published, revoke or rotate it immediately.

## Managed production target

Next.js exports the mobile app for Vercel. Supabase provides Auth, PostgreSQL and private Storage. Production needs no Docker server. The previous local app is retained for offline development and migration. These environments are independent.

### Operator checklist

1. Use a dedicated free Supabase project. Disable public signup and anonymous sign-ins. Apply [the migration](supabase/migrations/001_household.sql) once on a new project. Never reset an existing database during a release.
2. Create the two email/password accounts in Auth. Bind the two verified user IDs in the administrative SQL console using the statement below. Neither account can grant membership. Replace the placeholders with UUIDs.

```sql
insert into public.household_members(user_id,slot)
values ('<first-user-uuid>',0), ('<second-user-uuid>',1);
```

3. Configure the Vercel project with the Next.js preset, Node 24 and the default build command. Provide only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (starting with `sb_publishable_`). No database password, service role or personal token belongs in the frontend. Deploy from the project root. Do not upload local data or environment files. Use a separate Supabase project for any preview that needs test data.
4. After release, verify the URL from two phones. Each person uses their own email and password. In Safari use Share and Add to Home Screen. Before entering new records, import the local JSON backup once if migrating an existing household. Verify counts and a sample receipt. The import replaces all shared records and does not change Auth membership.

Run `npm run build` to export to `out/`. A local build without configuration displays a setup message. `npm run test:cloud` builds with fake settings and runs Chrome against simulated HTTP responses. Rebuild with real settings before publishing. Run `sh tests/policies.sh` with PostgreSQL tools to test policies in a temporary cluster.

The free tiers have quotas. Inactive free databases may pause. Export backups regularly and protect the files. Uploaded attachments from failed writes can remain in private Storage. Review unreferenced files before reclaiming space.

## Run on this computer

Use Node.js 24 and npm. From the project directory run:

```sh
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:3000). Use the exact address shown in the terminal. Without server environment variables, the first local start creates `data/.env.local` with two independent random keys. Use the value after `KEY_A=` or `KEY_B=`. Existing installations can still use their ignored `data/access.txt` until migrated. Keep this file private. Stop the server with Ctrl+C. Run `npm start` to reuse an existing build or `npm run dev` to rebuild and start again.

Local mode listens on this computer only. The phones need a shared HTTPS deployment. The app requires connectivity and stores only the theme preference in browser local storage.

## Data and recovery

The local database lives at `data/home.sqlite`. Managed production keeps records in Supabase and uses a private bucket for receipts. Data does not automatically transfer between installations. Use the profile JSON download to migrate. The JSON includes profiles, records, tasks, preferences and receipts. It excludes access keys and sessions. CSV is for reporting only.

Download a JSON backup before each upgrade or restore. Keep encrypted copies off the server and enable volume snapshots if available. To restore, select the JSON file under the profile data controls, verify the count and confirm replacement. Test this on a separate instance first. A running WAL database may also need its sidecar files. Use the logical export or a consistent SQLite backup instead of copying the main database alone.

Both modes accept JPEG, PNG, WebP and PDF attachments up to 2 MB each. The local server limits the household to 50,000 ledger entries and approximately 120 million serialized characters including base64 attachments. Keep files small and export regularly. The backup is held in memory during import and export.

## Verification

```sh
npm run check
npm run build
npm test
npm run test:mobile
```

The mobile suite uses installed Chrome with temporary profiles and test-only data. To verify the optional local container in isolation:

```sh
docker build -t household:local-check .
docker run --rm -i --network none household:local-check node --input-type=commonjs < tests/container.cjs
```

See [project scope](docs/PROJECT.md), [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [implementation status](IMPLEMENTATION_PLAN.md) and [agent instructions](AGENTS.md).
