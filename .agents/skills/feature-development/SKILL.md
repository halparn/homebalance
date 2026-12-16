---
name: feature-development
description: Implement a new Homebalance capability or extend an existing user flow across shared logic, persistence and UI. Use when the user asks for a working change.
---

# Deliver a feature

Translate the request into a short acceptance example with a starting state, user action and observable result. Check the [product guide](../../../docs/PROJECT.md) and the applicable directory instructions from [the root](../../../AGENTS.md).

1. Trace the nearest existing flow. Decide whether the new state belongs to the device, a draft form or the shared household. For example, a list filter should not increment the household version.
2. Implement the smallest complete path through the affected layers. Keep calculations shared across local and managed clients. For persisted changes check validation, old JSON backups, both adapters and the effect on the other member.
3. Add a regression case for the acceptance example. Select checks from the [verification map](../../../docs/engineering/verification.md). For visible changes exercise both languages and small screens.
4. Update the user-facing rule if behavior changed. Report what works, the checks actually run and any remaining migration or deployment steps. Keep publication separate.
