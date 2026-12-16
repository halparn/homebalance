# Shared product code

Use the [product guide](../docs/PROJECT.md) for behavior and the [verification map](../docs/engineering/verification.md) for test selection.

- Keep the shared calculations in [model.js](model.js). Amounts are integer kuruş. The split describes member 0's obligation regardless of who paid. Transfers affect balances only.
- Keep active minutes, waiting time and effort points distinct. Recompute [rewards](rewards.js) from the edited history. Preserve the scheduled date in occurrence IDs when tasks rotate.
- Keep stored job names and category keys stable. Translate built-in labels through [locale.js](locale.js) and [en.json](en.json). Preserve member names and notes as entered.
- Check both layouts when changing shared components. The local and managed entry points use [the same React app](main.jsx).
