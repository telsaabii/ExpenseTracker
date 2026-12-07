# Personal Expense Tracker — Design

Date: 2026-12-06
Status: Approved by owner 2026-12-06

## Intent and why

A personal finance tracker for one person (the owner) that runs only on their own PC at `localhost`. They split rent and bills with a housemate (their brother), and they want to:

- know where their money goes each month (rent, utilities, gym, transport, food, and so on)
- know their real current balance
- see what their balance will be in N months if they keep spending at the current rate
- see how buying items on their wishlist would change that picture

Business spending is **out of scope**.

## Goals

1. **Log expenses** with a date, amount, category, fixed/variable type, account (Bank/Cash), optional note, and shared-bill details (below).
2. **Log income** with a date, amount, source (for example "Salary" or "Freelance"), account, and whether it is recurring.
3. **Group by month**: a month view showing the expense list, totals by category, the fixed vs variable split, income, and net (income − spending) for the month.
4. **Shared bills with the brother**, covering all three cases: I paid in full, he paid in full, or we split.
5. **Accounts**: Bank and Cash. Transfers between them (for example an ATM withdrawal) move money without counting as spending or income.
6. **Recurring entries**: define rent, gym, salary and similar items once; the app produces each month's entry automatically.
7. **Wishlist** with price, priority, optional target date, and the numbers described below.
8. **Projection** of the balance for the next N months (N chosen by the user, default 6), with or without selected wishlist items.
9. **Dashboard**: current total balance, the brother tab, this month vs last month, and a projection chart.

### Nice-to-have (in v1 if cheap, otherwise next)

- Monthly budget per category, with an over-budget warning.
- Emergency fund target and a "months of runway" figure (balance ÷ average monthly spending).
- Annual or irregular costs spread across months in the projection.
- CSV export and import (backup, bank statements).

## Non-goals

- Business spending.
- Multiple users, login, or authentication. It runs on localhost only.
- Cloud sync, hosting, or a mobile app.
- Automatic bank connections.
- Investment or crypto tracking.

## Anti-goals (failures even if it "works")

- A balance that is wrong because of shared bills, for example counting the full rent as the owner's spending when the brother owes half.
- So much friction when entering an expense that the owner stops logging. Adding an expense must take only a few seconds.
- Data loss. All data must live in one local file that is easy to back up.

## Constraints

- Runs locally with `npm run dev`; data lives in a single SQLite file inside the project (`data/expenses.db`, gitignored).
- A single currency, set in Settings; default **USD**.
- Money is stored as integer minor units (cents) to avoid floating-point errors.

## Approaches considered

| Approach | Trade-offs | Decision |
|---|---|---|
| **A. Next.js (App Router) + SQLite** | One project and one process; server actions replace a separate API; React + TypeScript; easy charts. Slightly more setup than Streamlit. | **Chosen by owner.** |
| B. Vite React + Express + SQLite | Same result with two apps/processes and more boilerplate, for no gain with a single user. | Rejected |
| C. Python + Streamlit | Fastest to get on screen, but little control over the UI; the custom flows (shared bills, wishlist what-ifs) get awkward. | Rejected |
| Supabase backend | Adds accounts, network and hosting that a one-person localhost app doesn't need. | Rejected |
| Google Sheets | Projection formulas get fragile, and the sheet would be maintained by hand. | Rejected |

## Decided behaviour

### Shared bills (decided with the owner)

Each expense has:
- `total` — the full bill amount
- `paidBy` — `me` | `brother` | `split`
- `myShare` — the owner's portion; defaults to 50% of the total for shared bills and 100% for personal ones, and is editable

Derived values:
- **My spending** = `myShare` (always). This is the figure used for monthly totals, categories, and projections.
- **My cash out** = `total` if `me`, `0` if `brother`, `myShare` if `split`. This reduces the chosen account.
- **Brother tab change** = my cash out − myShare. A positive value means he owes me; a negative value means I owe him.

A **Settlement** entry records a repayment between the brothers. It moves cash in or out of an account and changes the tab, but it is neither spending nor income.

The dashboard shows "Brother owes you X" or "You owe brother X".

### Accounts and balance (decided with the owner)

- Two accounts: **Bank** and **Cash**, each with an opening balance set in Settings.
- **Total balance** = Bank + Cash. The **net position** additionally includes the brother tab, and the dashboard shows both.

### Starting point and history *(builder's call)*

- Opening balances have an **"as of" date**, called the start date.
- An account's balance = its opening balance (as of the **start** of the start date) + all cash movements dated **on or after** the start date. *(Changed 2026-12-07 at the owner's request: entries logged on the start date must subtract.)*
- Entries dated **before** the start date may be added as *history*. They count toward monthly views and the 3-month averages but **do not** change balances, so nothing is counted twice.
- Recurring rules generate entries only for dates on or after the start date.

### Which "balance" each number uses *(builder's call)*

- **Cash balance** (Bank + Cash) is used for the wishlist "balance after buying", "months until affordable", the emergency buffer, runway, **and the projection line**. An unsettled tab is not money you can spend.
- **Net position** (cash + brother tab) is shown on the dashboard as its own labelled figure, and on the projection chart as a dashed reference line ("if the tab were settled").

## Builder's calls (proposed, owner can override)

- **Categories** (editable list): Rent, Utilities (Electricity, Water, Internet, Gas as sub-labels or separate categories), Gym, Transportation, Food & Groceries, Eating Out, Phone, Subscriptions, Health, Clothing, Entertainment, Other. Each has a default fixed/variable type that is pre-filled on entry.
- **Fixed vs variable**: a field on each expense, pre-filled from the category.
- **Recurring rules**: amount, category, day of month, account, and shared-bill defaults. When the app opens, it generates any missing entries up to today. Generated entries are editable, for example when the electricity bill differs from the usual amount.
- **Projection method**, per future month:
  - income = the sum of active recurring income rules
  - fixed spending = the sum of active recurring expense rules (my share)
  - variable spending = the average monthly total, over the last 3 complete months (fewer if less history exists), of expenses that are **flagged variable on the entry itself** and **were not generated by a recurring rule**. Generated entries store `recurringRuleId`, so there is no double counting with the fixed line.
  - Recurring cash movements use cash out (what you actually pay), not just your share. If the brother usually pays a bill, set the rule's `paidBy` to reflect that.
  - balance(month n) = balance(month n−1) + income − fixed − variable − wishlist items planned for that month
  - Starting balance = the current **cash** balance (see "Which balance").
  - **The current month counts as month 0**: remaining = recurring entries not yet posted this month + max(0, average variable spending − variable spending already logged this month). Months 1…N are full calendar months.
  - The chart shows the baseline line and, when wishlist items are toggled on, a "with wishlist" line.
- **Wishlist numbers per item**:
  - balance right after buying it now (cash balance − price)
  - monthly savings rate = average(income − spending) over the last 3 months
  - months until affordable while keeping the emergency buffer, if one is set: `ceil((price − (balance − buffer)) / savingsRate)`
  - if a target date is set: the amount to save per month to reach it
  - toggling "plan for month X" includes it in the projection
  - marking it bought turns it into a real expense
- **Pages**: Dashboard, Transactions (with a month picker; add/edit expense, income, transfer, settlement), Recurring, Wishlist, Projection, Settings.
- **Stack details**: Next.js (latest stable, App Router, TypeScript), SQLite through `better-sqlite3` with Drizzle ORM for the schema and migrations, Tailwind for styling, Recharts for charts. Server actions handle writes.
- **Tests**: unit tests (Vitest) for the money logic: shared-bill derivations, balance, the brother tab, the projection, and the wishlist math.

## Left to the builder

- Visual design and layout details.
- Exact component structure.
- Exact table and column names.
