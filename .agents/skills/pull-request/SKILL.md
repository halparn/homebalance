---
name: pull-request
description: Prepare or update Homebalance pull requests, organize commits and summarize review evidence. Use for PR packaging and submission, not an independent code review.
---

# Prepare a pull request

Read [repository rules](../../../AGENTS.md) and [contribution conventions](../../../CONTRIBUTING.md). Use the authorized GitHub connector for remote operations. Confirm the base and head. Development targets dev. For production, follow the release procedure in CONTRIBUTING.md and open the approved release/* branch against master.

1. Inspect the exact outgoing files and changes. Group related behavior and tests. Check proposed titles with `npm run check:subject -- "<subject>"`. Run `npm run check:secrets` before pushing.
2. Follow the [PR template](../../../.github/pull_request_template.md). Explain the user impact, evidence and any migration or recovery implications. Distinguish local checks from hosted CI and mark simulations clearly.
3. For a draft in chat, return the proposed title and body. For an authorized remote update, check for an existing matching PR before creating one. Recheck the head after concurrent changes or an uncertain network result.
4. Verify the resulting URL, branches and status. PR creation does not authorize merging. Use Rebase and merge only when separately approved.
