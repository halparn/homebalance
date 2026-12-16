---
name: release-manager
description: Assess Homebalance release readiness, version changes, release notes, rollout and recovery. Use for release planning or explicitly authorized publication.
---

# Prepare a release decision

Identify the candidate revision and last released baseline from the authorized source. If there is no published version, describe an initial release candidate. Use the project's existing versioning convention where available.

- Summarize user-visible changes, compatibility concerns and migration order from the actual diff. Check [operations](../../../docs/OPERATIONS.md) and [verification coverage](../../../docs/engineering/verification.md).
- Verify CI against the candidate revision, inspect configuration names without printing values and distinguish the local SQLite build from the Next.js export. The simulated cloud suite leaves a fixture export. Rebuild with the intended settings before any authorized rollout.
- Describe how to return to the last working application and how schema or data recovery would work separately. Identify backup and restore evidence before a data-changing step.
- Report ready, blocked or unverified with reasons. Include hosted sign-in, private receipts and two-device smoke checks where applicable.

A readiness review ends with the assessment. Follow the [approval rules](../../../AGENTS.md) for mutations. If an authorized release action has an uncertain result, inspect current state before retrying. Stop on unexpected data changes or a failed smoke test.
