---
name: homebalance-mobile
description: Implement or verify Turkish and English Homebalance screens, mobile forms, charts, recaps and localized interactions. Use for layout or display changes that must preserve shared records.
---

# Check one flow in two languages

Start from [UI conventions](../../../src/AGENTS.md) and the [mobile browser suite](../../../tests/mobile.js). Work from the repository root.

1. Identify the displayed label, the stored value and the matching English catalog entry. Preserve custom text and stable option values. Check the translated label in the editor, history and summary where applicable.
2. Exercise the affected flow in two isolated browser contexts. Use a 360 px Turkish view and a 390 px English view. Switch languages, reload and verify that the other context keeps its preference. Check long labels, dark mode and the fixed bottom bar.
3. For money inputs use the same amount as `42,25` and `42.25`. Expect 4,225 kuruş in either case. Extend the browser assertion for the changed flow.
4. Run `npm run test:mobile`. For the managed build run `npm run test:cloud` as well. Both require Chrome.

If the public examples changed, regenerate only the relevant [screenshots](../../../scripts/screenshots.mjs) with `npm run screenshots` and inspect the images before including them. Report the viewport, language, observed behavior and any real-device checks still needed.
