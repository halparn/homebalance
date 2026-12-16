---
name: homebalance-access
description: Review Homebalance changes to membership, sync conflicts, receipt access or Supabase migrations. Use for authorization and persistence behavior across local and managed modes.
---

# Verify household boundaries

Choose the affected paths in the [verification map](../../../docs/engineering/verification.md). Run local commands from the repository root using synthetic identities.

- For a session change, trace the authenticated user through [membership lookup](../../../app/supabase.ts) and [database policies](../../../supabase/migrations/001_household.sql). Check that selecting another payer never changes access.
- For a write, reason through two clients reading version N. The first saves N+1. The second should be rejected and prompted to retry. Verify that the accepted record survives.
- For an attachment, check upload, authorized download, replacement and removal of the last reference. Cloud upload and document update are separate. Include the stale-write case when reviewing cleanup.

Run `sh tests/policies.sh` for SQL changes and `node --test tests/core.test.js` for local sessions and receipts. Use `npm run test:cloud` for browser request changes. The simulated browser suite does not validate hosted policies or storage.

Report the result for member A, member B and a nonmember where relevant. Label untested paths explicitly. Never apply a migration, change access or remove files from a hosted project as part of a review.
