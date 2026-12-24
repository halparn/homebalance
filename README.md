# Alesio

[Alesio](https://alesio.app) helps households manage expenses and responsibilities together. In managed mode, open My homes to create or join a home, split an expense among selected members, record a transfer or assign a task. The original two-person dashboard also supports detailed budgeting, recurring expenses and chore insights. See who paid for groceries, who handled the chores and what’s left to settle. Money and effort stay separate, so a higher payment never turns into chore points.

<p align="center">
  <img src="docs/images/dashboard.png" width="31%" alt="Monthly spending and contribution breakdown for two household members" />
  <img src="docs/images/chores.png" width="31%" alt="Chore points and one-tap activity logging" />
  <img src="docs/images/insights.png" width="31%" alt="Expense categories in dark mode" />
</p>

The screenshots show the English interface with fictional data. Turkish is the default. Each device remembers its language and theme.

## Quick start

Use Node.js 24 and npm. Local mode runs with SQLite and needs no cloud account.

```sh
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). On a fresh install, the server generates two keys in the ignored file `data/.env.local`. Paste the value of `KEY_A` into the sign-in form. To try the second profile, open a private browser window and use `KEY_B`. Existing installations can keep using `data/access.txt`.

**Try a settlement.** Record a shared expense of ₺1,200 paid by the first member. Keep the 50/50 split. The second member owes ₺600. Log a transfer of ₺600 from the second member. The balance settles and total spending stays at ₺1,200.

**Record expenses.** Choose One-time or Recurring in Add expense. For example, schedule an estimated TRY 800 utility bill. When the payer confirms TRY 750, the household total includes TRY 750 once and the payer receives credit.

**Track chores.** Choose Log chore or Plan in Add chore. For example, 45 active minutes at 1.5 effort earn 67.5 points. Open Chore insights to explore contributions by member, physical or mental work, activity and day.

**Explore spending.** Open Insights and select Expenses. Filter by fixed, variable or periodic costs, then tap a category for payments and six months of history. Use the calendar to inspect a day or hide fixed expenses. Category budgets are shared across the household.

## How it works

| Design choice        | Behavior                                                                                                                         | Implementation                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Integer currency     | Splits allocate every kuruş, including the remainder on odd totals.                                                              | [Ledger calculations](src/model.js)                          |
| Versioned writes     | If two devices edit the same version, the second write is rejected. The client refreshes and asks the user to retry.             | [Cloud adapter](app/supabase.ts)                             |
| Household access     | Two account IDs share a ledger. Row-level policies guard the data and private receipts.                                          | [PostgreSQL policies](supabase/migrations/001_household.sql) |
| Task notifications   | Managed users can opt in per device and filter chore, expense and budget alerts by account.                                      | [Push setup](docs/OPERATIONS.md#task-assignment-push)        |
| Recurring chores     | Completing a task records active minutes once per occurrence. Monthly schedules preserve the intended day across shorter months. | [Recurrence tests](tests/features.test.js)                   |
| Derived achievements | Editing history recalculates streaks, badges and the monthly recap.                                                              | [Reward rules](src/rewards.js)                               |

The React UI runs in two modes. The local build uses Vite and Node.js with SQLite. The managed build uses Next.js static export with Supabase Auth, PostgreSQL and Storage. They share the same domain logic and use separate data stores. The app needs a connection to its backend.

## Engineering handbook

[Follow a balance calculation](docs/README.md#a-worked-example) from product rule to test, or use the [verification map](docs/engineering/verification.md) to find the checks for a specific change. The [Codex guide](docs/engineering/codex.md) explains directory rules and includes example requests for ledger, access and mobile reviews.

## Verification

| Command                 | Checks                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `npm test`              | Ledger arithmetic, access control, persistence, scheduling, rewards and commit conventions |
| `npm run test:mobile`   | Two isolated Chrome sessions against the local server                                      |
| `npm run test:cloud`    | Next.js build and browser flows against simulated Auth and PostgREST responses             |
| `sh tests/policies.sh`  | Member and nonmember permissions in a temporary PostgreSQL cluster                         |
| `npm run check`         | Formatting                                                                                 |
| `npm run check:secrets` | Credential patterns and sensitive paths in a full Git checkout                             |

Browser tests and `npm run screenshots` use installed Chrome. Policy tests require PostgreSQL command-line tools. Real cloud access and phone installation require a configured deployment.

[Product guide](docs/PROJECT.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) · [Deployment and recovery](docs/OPERATIONS.md) · [Contributing](CONTRIBUTING.md)

For a manual group-home trial, run `npm run preview:homes` with PostgreSQL command-line tools on PATH and open <http://127.0.0.1:4175>. Choose a sample member and home. Each run starts a fresh temporary database with three members sharing one TRY 1,200 expense. Receipt storage and device push require the managed environment.
