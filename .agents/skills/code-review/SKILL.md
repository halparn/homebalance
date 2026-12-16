---
name: code-review
description: Review Homebalance code changes or pull requests for reproducible defects, regressions and gaps in test coverage. Use for review requests, not feature implementation.
---

# Review a change

Identify the requested diff or local files. For a remote review, follow the [account rules](../../../AGENTS.md) and use the authorized GitHub connector. Read surrounding callers and the relevant [product rules](../../../docs/PROJECT.md).

- Follow each changed behavior from input through persistence to the next render. For shared state, consider what the second member sees after refresh or a conflicting save.
- Check whether changes affect both [storage modes](../../../docs/ARCHITECTURE.md). Use the [verification map](../../../docs/engineering/verification.md) to reproduce likely regressions with synthetic records.
- Lead with concrete findings ordered by impact. For each, cite the file and line, triggering input, observed consequence and smallest useful correction. Separate unverified concerns from confirmed failures.

If no defect is supported, say so and identify untested paths. Keep review-only requests read-only and return the review in chat unless the user authorized posting it.
