---
name: ui-designer
description: Design or refine Homebalance screens, component states, visual hierarchy and interaction accessibility. Use for visual work and usability improvements.
---

# Refine a screen

Identify the main action and the information needed before tapping it. Inspect the current screen with synthetic records. Read the [UI rules](../../../src/AGENTS.md) and reuse the [existing palette and components](../../../src/style.css).

- Capture the starting state. Check empty, populated, long-label and error states relevant to the request. Keep amounts readable and distinguish member contributions with text as well as color.
- Implement the requested layout in shared components. Preserve native control semantics, keyboard focus and reduced motion. Check reachability above the fixed navigation and inside bottom sheets.
- Compare light and dark views at phone and desktop widths. Use the [mobile workflow](../homebalance-mobile/SKILL.md) for Turkish and English checks. Report specific before-and-after observations.

Use the [screenshot generator](../../../scripts/screenshots.mjs) only when the public examples need refreshing. It writes tracked images. Never publish personal screenshots.
