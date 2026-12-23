# Household product guide

The two members share a ledger, work history and planner. Personal entries stay visible to both people but do not affect shared totals. Use the timeline filters for individual records and the dashboard month picker for past reviews.

Each signed-in member controls their own name, avatar, color and ledger entries. Either member can plan a task for either person. Only the assigned person can mark it complete and record the work or payment. Beneficiaries and expense splits do not change who owns the entry.

## Finance

Money uses integer kuruş. Each shared charge allocates the rounded first member's share and assigns the exact remainder to the second. A payment made entirely on behalf of one member assigns that member 100%. The net credit equals paid minus owed plus transfers sent minus transfers received.

With equal shares, payments of TRY 20,000 and TRY 14,000 leave TRY 3,000 owed to the first member. A transfer from the second member for that amount settles the debt. Transfers do not increase spending. The expense screen also shows the cumulative balance through the selected month.

Both members can choose One-time or Recurring in the current month's expense form. Recurring plans can use fixed or estimated amounts and repeat daily, weekly, every two weeks, monthly or yearly. Each occurrence counts toward spending and budget use in its scheduled month. Only the payer should select “I paid”. This replaces the pending amount with one shared expense credited to that member. Balances, activity reports and awards use confirmed records. Payments for an earlier month default to the scheduled day or the first of that month and can be dated within it.

Changes and removals apply from the current month onward and keep recorded payments. Deleting a payment reopens the bill if active that month. Existing planner payment reminders stay visible under recurring expenses until removed. They remain separate from budgeted plans to prevent automatic duplication.

### Reporting periods and contribution shares

Overview, Expenses and Chore insights share the selected period. The default is the selected month, with weekly, yearly and custom date options. Expense forecasts, calendar and monthly budget limits appear in the monthly report. Within a custom period, paid charges use their payment date and pending obligations use their due date. An undated monthly obligation falls on the first day for this calculation.

Home shows each member's share of confirmed shared payments, active work and effort points. Within categories, payment shares use confirmed shared payments and chore shares use active minutes. Pending bills are listed separately from member contributions.

### Spending analysis

Insights separates Overview, Expenses and Chores. Expense type is independent of category. A cleaning service can be fixed while cleaning supplies are variable. Choosing a type does not schedule a payment. Scheduled bills default to fixed for known amounts and variable for estimates. Members can override the reporting type. Older unlinked payments default to variable until edited. The cleaning category keeps its original key. The picker includes the built-in catalog even for older snapshots.

Monthly expenses include outstanding scheduled bills once. The calendar, payer contributions, transaction averages and largest payments only use confirmed shared expenses. The calendar can exclude fixed payments. Category detail follows the active type filter. Category limits are shared, apply to all months, and can be removed by saving zero. General and category budgets are independent.

Daily availability divides the nonnegative remaining budget by days left including today, rounded down to whole kuruş. The forecast adds the current daily average of unscheduled variable spending for each future day, counting periodic and fixed costs just once. The yearly chart compares January through the selected month across three years. An in-progress month includes only known charges.

## Labor and scheduling

Only active minutes earn points. Multiply them by 0.75, 1, 1.25, 1.5 or 2. A 45-minute hard task earns 67.5 points. Waiting time is tracked separately. Favorites log today's work with the saved defaults. The chore editor offers Log chore and Plan. Switching modes preserves the activity, active minutes, effort and note. Plans store a snapshot of the chosen duration and effort. Only the assignee can complete a due task. Completion records shared work with zero waiting time. The owner can adjust the recorded time in history. The pending estimate counts each visible unfinished task once, including only the next occurrence for recurring tasks.

Chore insights show the household score split and targets for the period. Person and physical or mental filters apply to the details, active time breakdown and monthly trend. Category, activity and day groups open the corresponding records. Activities are ordered by frequency. Selecting a month in the six-month chart keeps the comparison window in place. Personal entries and pending tasks never contribute to shared totals.

The in-app bell and its count show due chores only to their assignee. Both members can still see all chores in the planner and due payment reminders in the bell. Due tasks generate an entry when marked complete. Repeated charges require confirmation. The next due date follows the previous scheduled date, including overdue cycles. Monthly schedules preserve the original day when possible. Completed work is credited on its actual completion day. Editing or deleting a ledger record does not rewind the planner. Remove an unwanted plan separately.

In the managed app, enable phone notifications per device in Profile. Each member can separately select categories and a minimum transaction amount across their own devices. The enrollment language applies until re-enrollment. Alerts may display amounts on the lock screen. Tapping opens chores or expenses. Delivery is best effort.

- New assignments and rotations alert the recipient. Completing a chore alerts the other member if they assigned it after assignment tracking began. Self-assignment never alerts the actor.
- Shared expenses, fixed payments and transfers notify the other member. Expense edits and deletions default to off. The minimum defaults to TRY 0 and applies to all five transaction types. Personal charges never generate these alerts.
- Each device can receive one alert per month at 80% of budget and another when over budget, independently for the overall budget and each category limit. A jump directly over budget sends only the over-budget alert. Unpaid scheduled costs count toward spending.
- Istanbul time governs reminders. Today's chores are summarized at 09:00 and unfinished ones at 18:00. Yesterday's overdue chores are summarized at 10:00. Dated unpaid bills can trigger a reminder at 09:00 on the due date or one day earlier. Monthly dates clamp to month end. Both members can receive a spending summary at 20:00 on the last day.

## Rewards

Lifetime levels start at 0, 100, 500, 1,500, 5,000 and 10,000 shared points. The profile lists badge requirements. The monthly review awards titles for the higher score, higher paid amount, more jobs and higher points in cleaning, cooking, litter care, mental work and jobs lasting at most ten minutes. Competitive humor adds the lower-score and later-first-job titles. Ties do not produce individual winners. Balances, awards and monthly reviews are derived from records after each correction. Current budget and humor settings also apply to historical reports.

Sharing uses the device share sheet or clipboard. It includes financial totals. No public report link is generated.

## Managed access requests

The managed login accepts access requests for a Google account email. An operator reviews pending addresses in the Dashboard Table Editor under private.access_requests and sets the status to approved or rejected. Approval permits account creation. A household membership is separately required to read household data. Existing members can continue using their passwords.

For rollout, apply the access request migration and enable public.check_signup_approval as the Before User Created hook **before** allowing new signups. Configure the Google provider with its server-side OAuth credentials, register the Supabase callback URL with Google, and allowlist the application origin in Supabase Auth. Keep anonymous sign-ins disabled. Removing an approval only affects account creation. Remove the household membership to revoke access to household data.

## Additional homes

An authenticated member can open My homes, create a home with a display name, or join using the home code shared by its owner. The owner must invite the account's email first. Each home has its own members, expenses, transfers, tasks and balances. A shared expense assigns integer kuruş to the selected participants at creation. Ties for the remaining kuruş follow member UUID order. Transfers increase the sender's balance and decrease the recipient's balance. Only the assigned member can finish a task. Removed members retain their history and lose access. The original two-person ledger and its detailed reports remain accessible to its original members.

When both original slots are present during migration, HomeBalance appears under My homes. Slot 0 owns this home. Its shared expenses and transfers follow edits to the original ledger. Group entries appear in My homes. Personal entries, receipts and advanced planning stay in the original dashboard.

Group homes support equal or exact per-member shares, expense receipts, monthly budgets and recurring bills. A member confirms each due bill to book its expense. A bill starting on January 31 returns to March 31 after February. Tasks can rotate among active members when the assignee completes an occurrence. The group monthly summary shows recorded spending, remaining budget and completed tasks by scheduled date. Device alerts for group entries follow membership and notification preferences.
