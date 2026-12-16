# Database and storage

Use [the initial migration](migrations/001_household.sql) to trace roles, grants and policies. Membership comes from the authenticated user ID. A payer, performer or profile name is never an authority.

- Keep two unique slots and private receipt access. Check inserts, updates and deletes as well as reads. Do not grant household members the ability to assign their own slot.
- Keep applied migrations intact. For schema changes add an ordered migration and include it in [the temporary PostgreSQL harness](../tests/policies.sh) before the assertions.
- Exercise both members, an unrelated identity and stale versions. Record any hosted behavior the local stand-ins cannot verify. Publishing or destructive recovery requires explicit authorization under the [root rules](../AGENTS.md).
