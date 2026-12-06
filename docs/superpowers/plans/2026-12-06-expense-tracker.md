# Personal Expense Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-user, localhost-only Next.js app that tracks expenses (including bills shared with a brother), income, Bank/Cash balances, recurring entries and a wishlist, and projects the balance N months ahead.

**Architecture:** All money logic lives in pure TypeScript functions under `src/lib/domain/`, which are unit-tested and know nothing about the DB or React. A thin repository layer (`src/lib/repo/`) reads and writes SQLite through Drizzle and feeds those functions. Pages are React Server Components that call the repo; writes go through server actions followed by `revalidatePath`.

**Tech Stack:** Next.js (latest stable, App Router, TypeScript, `src/` dir), Tailwind CSS, better-sqlite3 + drizzle-orm + drizzle-kit, Recharts, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-expense-tracker-design.md`

## Global Constraints

- Runs locally with `npm run dev`; data in a single SQLite file `data/expenses.db` (gitignored; the `data/` folder is created at boot if missing).
- Money is stored as integer cents everywhere (DB columns, domain functions). Convert only at the edges (`parseMoney` / `formatMoney`).
- Currency: single, set in Settings; default **USD**.
- Dates are local calendar strings `YYYY-MM-DD`; months are `YYYY-MM`. Never use `new Date().toISOString()` to get "today" (that is UTC). Use the `todayLocal()` helper from Task 1.
- No auth, no network calls, no cloud services.
- Before writing any Next.js code, read the relevant pages in `node_modules/next/dist/docs/` (server actions, `revalidatePath`, `serverExternalPackages`) rather than relying on remembered APIs.
- Sign convention: **brother tab > 0 means the brother owes me**.

## Review Focus

1. **Typed amounts like `12.5`, `$1,200`, ` 7 `, `-5`, `abc`, `1.234`, empty** should parse to cents or be rejected with a form error, never stored as NaN or as a negative. *(Task 1 test)*
2. **A recurring rule on day 31 (or 29/30)** should post on the last day of shorter months, not skip February or spill into March. *(Task 4 test)*
3. **Reloading the app several times a day** must not create duplicate recurring entries, and a generated entry the user deletes must not come back. *(Task 4 test)*
4. **A brand-new user with no history** should get a projection and wishlist numbers without NaN or Infinity: variable average 0, and "months to afford" shown as "not at current rate" when savings ≤ 0. *(Task 6 and Task 7 tests)*
5. **A shared expense whose share is edited to more than the total, or to a negative number** should be rejected, so the brother tab can't be corrupted. *(Task 3 test)*

---

## File Structure

```
src/
  lib/
    money.ts                 parseMoney, formatMoney
    dates.ts                 todayLocal, monthOf, addMonths, lastDayOfMonth, clampDay, completeMonthsBefore
    domain/
      types.ts               Txn, RecurringRule, Settings, Category, WishItem, enums
      shared.ts              deriveExpense, defaultMyShare, validateShare
      balance.ts             computeBalances
      recurring.ts           dueDates, ruleToTxn
      months.ts              monthSummary, avgVariableCents, avgMonthlySpendingCents, savingsRateCents
      projection.ts          project
      wishlist.ts            wishlistStats
    db/
      schema.ts              Drizzle tables
      client.ts              createDb(path), db singleton, runs migrations, seeds
      seed.ts                default categories + settings row
    repo/
      transactions.ts        list/create/update/delete, rows → Txn
      recurring.ts           list/create/update/delete, generateDue(db, today)
      categories.ts, settings.ts, wishlist.ts
  app/
    layout.tsx               nav: Dashboard, Transactions, Recurring, Wishlist, Projection, Settings
    page.tsx                 Dashboard
    transactions/page.tsx    + actions.ts, TxnForm.tsx
    recurring/page.tsx       + actions.ts
    wishlist/page.tsx        + actions.ts
    projection/page.tsx      + ProjectionChart.tsx (client)
    settings/page.tsx        + actions.ts
    api/export/route.ts      CSV export
drizzle/                     generated SQL migrations
tests/                       mirrors src/lib
```

## Domain types (`src/lib/domain/types.ts`, created in Task 2)

```ts
export type Account = 'bank' | 'cash';
export type PaidBy = 'me' | 'brother' | 'split';
export type CostType = 'fixed' | 'variable';
export type TxnKind = 'expense' | 'income' | 'transfer' | 'settlement';
export type SettlementDir = 'brother_paid_me' | 'i_paid_brother';

export interface Txn {
  id: number; kind: TxnKind; date: string; amountCents: number; account: Account;
  toAccount: Account | null;           // transfer only
  categoryId: number | null; costType: CostType | null;   // expense only
  paidBy: PaidBy | null; myShareCents: number | null;     // expense only
  source: string | null;               // income only
  settlementDir: SettlementDir | null; // settlement only
  recurringRuleId: number | null; note: string | null;
}
export interface RecurringRule {
  id: number; kind: 'expense' | 'income'; name: string; amountCents: number; account: Account;
  categoryId: number | null; costType: CostType | null; paidBy: PaidBy | null; myShareCents: number | null;
  source: string | null; dayOfMonth: number; startDate: string; active: boolean;
  lastGeneratedDate: string | null;
}
export interface Settings {
  startDate: string; bankOpeningCents: number; cashOpeningCents: number; tabOpeningCents: number;
  currency: string; emergencyBufferCents: number; projectionMonths: number;
}
export interface Category { id: number; name: string; defaultCostType: CostType; monthlyBudgetCents: number | null; sortOrder: number; }
export interface WishItem { id: number; name: string; priceCents: number; priority: 1 | 2 | 3; targetDate: string | null; plannedMonth: string | null; url: string | null; note: string | null; boughtTxnId: number | null; }
```

---

### Task 1: Scaffold, money and date helpers

**Files:**
- Create: the project via create-next-app, `vitest.config.ts`, `src/lib/money.ts`, `src/lib/dates.ts`
- Test: `tests/money.test.ts`, `tests/dates.test.ts`

**Interfaces:**
- Produces: `parseMoney(input: string): number | null`, `formatMoney(cents: number, currency?: string): string`, `todayLocal(): string`, `monthOf(date: string): string`, `addMonths(month: string, n: number): string`, `lastDayOfMonth(month: string): number`, `clampDay(month: string, day: number): string` (returns `YYYY-MM-DD`), `completeMonthsBefore(today: string, n: number): string[]` (the n full months before today's month, oldest first), `monthsBetween(fromMonth: string, toMonth: string): number`.

- [ ] **Step 1: Scaffold.** `git init`, then `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`. If it refuses because `docs/` exists, move `docs/` to the scratchpad, scaffold, then move it back. Then `npm i better-sqlite3 drizzle-orm recharts` and `npm i -D drizzle-kit vitest @types/better-sqlite3`. Add the scripts `"test": "vitest run"` and `"db:generate": "drizzle-kit generate"`. Add `data/` to `.gitignore`. Use a `vitest.config.ts` with the `@` alias pointing at `src` and environment `node`.
- [ ] **Step 2: Write failing tests**

```ts
// tests/money.test.ts
expect(parseMoney('12')).toBe(1200);
expect(parseMoney('12.5')).toBe(1250);
expect(parseMoney(' $1,200.00 ')).toBe(120000);
expect(parseMoney('0.07')).toBe(7);
for (const bad of ['', 'abc', '-5', '1.234', '1.2.3']) expect(parseMoney(bad)).toBeNull();
expect(formatMoney(120000)).toBe('$1,200.00');
expect(formatMoney(-500)).toBe('-$5.00');
// tests/dates.test.ts
expect(clampDay('2027-02', 31)).toBe('2027-02-28');
expect(clampDay('2028-02', 31)).toBe('2028-02-29');
expect(addMonths('2026-12', 1)).toBe('2027-01');
expect(completeMonthsBefore('2026-12-06', 3)).toEqual(['2026-09', '2026-10', '2026-11']);
expect(monthsBetween('2026-12', '2027-03')).toBe(3);
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL (modules not found).
- [ ] **Step 4: Implement both files.** `parseMoney` strips `$`, commas and whitespace and works with string math, not float multiplication (`"0.07"` must give `7`). `formatMoney` uses `Intl.NumberFormat('en-US', {style:'currency', currency})`.
- [ ] **Step 5: Run `npm test`.** Expected: PASS. Also run `npm run dev` and check that `localhost:3000` loads.
- [ ] **Step 6: Commit** `feat: scaffold app with money and date helpers`

### Task 2: Database schema, client and seed

**Files:**
- Create: `src/lib/domain/types.ts` (contents above), `src/lib/db/schema.ts`, `src/lib/db/client.ts`, `src/lib/db/seed.ts`, `drizzle.config.ts`, `drizzle/*` (generated)
- Test: `tests/db.test.ts`

**Interfaces:**
- Produces: `createDb(path: string): AppDb` (opens the file, runs `migrate()` from `drizzle/`, seeds if empty), `getDb(): AppDb` (singleton on `data/expenses.db`, cached on `globalThis` so dev hot-reload doesn't open a new connection each time).
- Tables mirror the domain types: `transactions`, `recurring_rules`, `categories`, `settings` (single row, id = 1), `wishlist`. Booleans are integers; enums are text. Add a unique index on `transactions(recurring_rule_id, date)`.
- Seed: settings `{startDate: todayLocal(), all openings 0, currency 'USD', emergencyBufferCents 0, projectionMonths 6}`. Categories and their default types: Rent fixed, Electricity variable, Water variable, Internet fixed, Gas variable, Gym fixed, Transportation variable, Groceries variable, Eating Out variable, Phone fixed, Subscriptions fixed, Health variable, Clothing variable, Entertainment variable, Other variable.

- [ ] **Step 1: Write a failing test.** `createDb(':memory:')` gives 15 categories and 1 settings row with currency `'USD'` and projectionMonths `6`. Calling the seed a second time doesn't duplicate anything.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Write the schema, run `npm run db:generate`, implement the client and seed.** Check in the bundled Next docs that `better-sqlite3` is in the default `serverExternalPackages`; add it to `next.config` if it isn't.
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: sqlite schema, migrations and seed`

### Task 3: Shared-bill derivation and balances

**Files:**
- Create: `src/lib/domain/shared.ts`, `src/lib/domain/balance.ts`
- Test: `tests/shared.test.ts`, `tests/balance.test.ts`

**Interfaces:**
- Consumes: types from Task 2.
- Produces:
  - `deriveExpense(e: {amountCents: number; paidBy: PaidBy; myShareCents: number}): {mySpendingCents: number; cashOutCents: number; tabDeltaCents: number}`
  - `defaultMyShare(totalCents: number, shared: boolean): number`. Shared gives `Math.round(total / 2)`; otherwise the full total.
  - `validateShare(totalCents: number, myShareCents: number): string | null`. Returns an error message, or null if valid.
  - `computeBalances(s: Settings, txns: Txn[]): {bankCents: number; cashCents: number; cashTotalCents: number; tabCents: number; netCents: number}`

Rules (from the spec): mySpending = myShare. cashOut = total if `me`, 0 if `brother`, myShare if `split`. tabDelta = cashOut − myShare. Balances start from the openings, and **only transactions with `date > s.startDate` count** (history doesn't move money). An expense subtracts cashOut from its account and adds tabDelta to the tab. Income adds to its account. A transfer moves money from `account` to `toAccount`. A `brother_paid_me` settlement adds to the account and subtracts from the tab; `i_paid_brother` does the opposite. `netCents = cashTotalCents + tabCents`.

- [ ] **Step 1: Write failing tests.** These are the spec's $100 electricity table:

```ts
expect(deriveExpense({amountCents:10000, paidBy:'me', myShareCents:5000})).toEqual({mySpendingCents:5000, cashOutCents:10000, tabDeltaCents:5000});
expect(deriveExpense({amountCents:10000, paidBy:'brother', myShareCents:5000})).toEqual({mySpendingCents:5000, cashOutCents:0, tabDeltaCents:-5000});
expect(deriveExpense({amountCents:10000, paidBy:'split', myShareCents:5000})).toEqual({mySpendingCents:5000, cashOutCents:5000, tabDeltaCents:0});
expect(defaultMyShare(10001, true)).toBe(5001);
expect(validateShare(10000, 10001)).not.toBeNull();
expect(validateShare(10000, -1)).not.toBeNull();
expect(validateShare(10000, 10000)).toBeNull();
```

  Balance test, with startDate `2026-12-01`, bank opening 100000, cash opening 5000:
  - a `2026-11-20` expense (history) changes nothing
  - a `2026-12-02` rent of 120000 paid by me with share 60000: bank 100000 − 120000 = −20000, tab +60000
  - a `2026-12-03` transfer of 2000 from bank to cash: bank −22000, cash 7000
  - a `2026-12-04` `brother_paid_me` settlement of 60000 into bank: bank 38000, tab 0
  - final: `{bankCents:38000, cashCents:7000, cashTotalCents:45000, tabCents:0, netCents:45000}`

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: shared-bill derivation and balances`

### Task 4: Recurring rules (pure + generation)

**Files:**
- Create: `src/lib/domain/recurring.ts`, `src/lib/repo/recurring.ts`, `src/lib/repo/transactions.ts` (list/create/update/delete plus row↔`Txn` mapping)
- Test: `tests/recurring.test.ts`

**Interfaces:**
- Consumes: `clampDay`, `addMonths` (Task 1), `getDb`/`createDb` (Task 2).
- Produces:
  - `dueDates(rule: RecurringRule, afterDate: string, uptoDate: string): string[]`. Returns one date per month (day clamped), keeping only `d > afterDate && d >= rule.startDate && d <= uptoDate`, ascending.
  - `ruleToTxn(rule: RecurringRule, date: string): Omit<Txn,'id'>`. Sets `recurringRuleId`.
  - `generateDue(db: AppDb, today: string): number`. For each active rule: `after = max(rule.lastGeneratedDate ?? '', settings.startDate)`; inserts `dueDates` with `onConflictDoNothing`; sets `lastGeneratedDate = today`; returns the number inserted. Runs in a single DB transaction.
  - Repo: `listTxns(db, {month?: string}): Txn[]`, `createTxn`, `updateTxn`, `deleteTxn`, `listRules`, `createRule`, `updateRule`, `deleteRule`.

- [ ] **Step 1: Write failing tests.**
  - `dueDates` for a day-31 rule from `2027-01-15` to `2027-03-31` gives `['2027-01-31','2027-02-28','2027-03-31']`.
  - With startDate `2027-02-10`, only the Feb and Mar dates come back.
  - `generateDue` on `:memory:` with settings startDate `2026-10-01`, a rule on day 1 starting `2026-10-01`, and today `2026-12-06` inserts 2 entries (Nov 1, Dec 1; Oct 1 is not after the start date). Calling it again the same day inserts 0. Deleting the Dec 1 entry and calling it again inserts 0.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: recurring rules with idempotent generation`

### Task 5: Month summaries and the Transactions page

**Files:**
- Create: `src/lib/domain/months.ts`, `src/lib/repo/categories.ts`, `src/lib/repo/settings.ts`, `src/app/layout.tsx` (nav), `src/app/transactions/page.tsx`, `src/app/transactions/actions.ts`, `src/app/transactions/TxnForm.tsx`
- Test: `tests/months.test.ts`

**Interfaces:**
- Consumes: `deriveExpense`, `validateShare`, `defaultMyShare` (Task 3), the repo from Task 4, `parseMoney`/`formatMoney`.
- Produces:
  - `monthSummary(txns: Txn[], month: string, cats: Category[]): {incomeCents; spendingCents; fixedCents; variableCents; netCents; byCategory: {categoryId: number; name: string; spentCents: number; budgetCents: number | null; over: boolean}[]}`. Spending always means `mySpendingCents`. Transfers and settlements are excluded. History entries **are** included.
  - `avgVariableCents(txns: Txn[], today: string): number`. Over `completeMonthsBefore(today, 3)`, sums expenses with `costType === 'variable' && recurringRuleId === null`, then divides by the number of those months that are ≥ the month of the earliest txn. Returns 0 if there are none.
  - `avgMonthlySpendingCents(txns, today): number` and `savingsRateCents(txns, today): number` (average of income − spending). Same month window and divisor rule.
  - `getSettings(db)`, `updateSettings(db, patch)`, `listCategories(db)`, `upsertCategory(db, c)`.
- Page: a month picker (`?month=YYYY-MM`, default the current month), the summary cards (income, spending, fixed/variable, net), a per-category table with budget bars (red when over), and the list of transactions for the month with edit and delete. The form switches fields by kind:
  - **expense:** amount, date, category (pre-fills fixed/variable), account, a "shared with brother" checkbox that shows paidBy + my share (default from `defaultMyShare`), note
  - **income:** amount, date, source (free text with a datalist of past sources), account
  - **transfer:** amount, from, to
  - **settlement:** amount, direction, account

  The form defaults to expense, today's date, and Bank. Server actions validate with `parseMoney` and `validateShare`, return field errors to the form, and call `revalidatePath('/', 'layout')`. The root layout calls `generateDue(getDb(), todayLocal())` once per request before rendering.

- [ ] **Step 1: Write failing tests.**
  - With today `2026-12-06` and variable non-recurring expenses of $300 in Sep, $600 in Oct and $300 in Nov (plus a recurring variable one in Nov, which must be ignored), `avgVariableCents` returns 40000.
  - With the earliest txn in Nov, the Nov total alone is the average.
  - With no txns, it returns 0.
  - `monthSummary` on a month with a shared $1,200 rent paid by me, $50 groceries and $3,000 salary gives spending 65000, income 300000, net 235000. A Groceries budget of 4000 gives `over: true`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `months.ts`, the repos, the layout, then the page/actions/form.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS. Then run `npm run dev` and do one of each kind by hand: add a shared expense paid by the brother, check it appears under the right month with your share, edit it, delete it.
- [ ] **Step 5: Commit** `feat: transactions page with monthly summaries and budgets`

### Task 6: Projection engine

**Files:**
- Create: `src/lib/domain/projection.ts`
- Test: `tests/projection.test.ts`

**Interfaces:**
- Consumes: `deriveExpense`, `avgVariableCents`, `clampDay`, `addMonths`, `monthOf`.
- Produces: `project(input: {today: string; cashStartCents: number; tabCents: number; months: number; rules: RecurringRule[]; txns: Txn[]; plannedWishes: {priceCents: number; plannedMonth: string}[]}): ProjectionPoint[]` with
  `ProjectionPoint = {month: string; incomeCents: number; fixedCents: number; variableCents: number; wishlistCents: number; balanceCents: number; balanceWithWishlistCents: number; netIfSettledCents: number}`. Length = `months + 1` (index 0 is the current month).

Algorithm (from the spec):
- Active rules only. Monthly income = Σ income rules' amount. Monthly fixed = Σ expense rules' `deriveExpense(...).cashOutCents`.
- **Month 0:** income and fixed include only rules whose `clampDay(currentMonth, day)` is later than today. variable = `max(0, avg − variable non-recurring mySpending already logged this month)`.
- **Months 1..N:** full income, fixed, and `avg`.
- `balance[i] = balance[i−1] (or cashStartCents) + income − fixed − variable`. `balanceWithWishlist` also subtracts the planned wishes in that month (wishes planned before the current month count in month 0). `netIfSettledCents = balanceCents + tabCents`.

- [ ] **Step 1: Write failing tests.**
  - today `2026-12-06`, cash 200000, tab 30000, months 2, rules: salary 300000 on day 25 and rent 120000 paid by me on day 1, variable avg 50000 with 20000 already spent this month, one wish of 80000 planned for `2027-01`.
    - Month 0: income 300000, fixed 0 (rent day already passed), variable 30000 → balance 470000.
    - Month 1: +300000 −120000 −50000 → 600000; with wishlist 520000.
    - Month 2: 730000; with wishlist 650000. netIfSettled month 2 = 760000.
  - **No history and no rules:** every point equals cashStart, and nothing is NaN.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: balance projection engine`

### Task 7: Wishlist

**Files:**
- Create: `src/lib/domain/wishlist.ts`, `src/lib/repo/wishlist.ts`, `src/app/wishlist/page.tsx`, `src/app/wishlist/actions.ts`
- Test: `tests/wishlist.test.ts`

**Interfaces:**
- Consumes: `computeBalances`, `savingsRateCents`, `monthsBetween`, `createTxn`.
- Produces: `wishlistStats(item: WishItem, ctx: {cashCents: number; bufferCents: number; savingsRateCents: number; today: string}): {afterBuyCents: number; affordableNow: boolean; monthsToAfford: number | null; perMonthForTargetCents: number | null}`
  - `shortfall = price − (cash − buffer)`. If shortfall ≤ 0, it's affordable now and monthsToAfford is 0. Otherwise, if the savings rate is ≤ 0, monthsToAfford is null. Otherwise `ceil(shortfall / rate)`.
  - `perMonthForTargetCents` is null without a target date. Otherwise `ceil(max(0, shortfall) / max(1, monthsBetween(currentMonth, monthOf(targetDate))))`.
- Repo: list/create/update/delete, `markBought(db, id, {date, account, categoryId})`. This creates an expense (paidBy `me`, share = price) and sets `boughtTxnId`.
- Page: items sorted by priority, then price. Each card shows price, balance after buying, "affordable now" / "in N months" / "not at current savings rate", the per-month target figure, a "plan for month" picker (`plannedMonth`) and a "Mark bought" button. Bought items move to a collapsed "Bought" section.

- [ ] **Step 1: Write failing tests.**
  - cash 100000, buffer 50000, rate 20000, price 90000 → shortfall 40000 → monthsToAfford 2, afterBuy 10000.
  - price 40000 → affordableNow true, monthsToAfford 0.
  - rate 0 with a shortfall → monthsToAfford null.
  - rate −5000 → null.
  - target date `2027-03-15` with today `2026-12-06` and shortfall 40000 → perMonth `ceil(40000/3) = 13334`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement the domain, then the repo, then the page.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS. Then in the browser: add an item, plan it for next month, mark it bought, and check it appears in Transactions.
- [ ] **Step 5: Commit** `feat: wishlist with affordability and planning`

### Task 8: Dashboard and Projection pages

**Files:**
- Create: `src/app/page.tsx`, `src/app/projection/page.tsx`, `src/app/projection/ProjectionChart.tsx` (`'use client'`, Recharts)

**Interfaces:**
- Consumes: `computeBalances`, `monthSummary`, `avgMonthlySpendingCents`, `project`, `listTxns`, `listRules`, `getSettings`, the wishlist repo.
- **Dashboard** shows:
  - Bank, Cash and Total cash
  - a brother tab card: "Brother owes you $X", "You owe brother $X" or "All square", with a "Settle up" link to the settlement form pre-filled with the amount and direction
  - net position
  - this month vs last month (spending, income, net)
  - runway = `cashTotal / avgMonthlySpending` in months (shown as "—" when the average is 0)
  - a small 6-month projection chart
- **Projection page:** an N input (`?months=`, default `settings.projectionMonths`, clamped 1–36), checkboxes for each unbought wishlist item (checking one with no `plannedMonth` plans it for next month for this view only), the chart (solid baseline, a second solid "with wishlist" line, dashed "if tab settled"), and a month-by-month table of income/fixed/variable/wishlist/balance.

- [ ] **Step 1: Implement both pages and the chart.**
- [ ] **Step 2: Verify in the browser** with real-ish data: set openings in the DB through Settings (Task 9 isn't built yet, so call `updateSettings` from a throwaway script or seed temporarily), add rent and salary rules and a few expenses. Check that the dashboard balances match a hand calculation and that the projection table matches `project()` output. Run `npm test` (still PASS) and `npm run build` (no type errors).
- [ ] **Step 3: Commit** `feat: dashboard and projection pages`

### Task 9: Settings, Recurring pages and CSV export

**Files:**
- Create: `src/app/settings/page.tsx`, `src/app/settings/actions.ts`, `src/app/recurring/page.tsx`, `src/app/recurring/actions.ts`, `src/app/api/export/route.ts`, `README.md`

**Interfaces:**
- Consumes: the settings, category and recurring repos and `generateDue`.
- **Settings page:**
  - start date and Bank/Cash/opening-tab balances. Help text: "Balances count only entries after this date; earlier entries are history."
  - currency (text, default USD)
  - emergency buffer
  - default projection months
  - category editor: name, default fixed/variable, monthly budget, add/rename (no delete if it's in use)
- **Recurring page:** a list of rules with active toggles. The form mirrors the expense/income form plus day-of-month (1–31) and a start date (default today). Saving calls `generateDue` immediately.
- **Export:** `GET /api/export` returns `transactions.csv` (all columns, amounts as decimal dollars), linked from Settings.
- **README:** how to run (`npm i`, `npm run dev`) and how to back up (copy `data/expenses.db`).

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify in the browser.** Change the start date and confirm the Dashboard balances shift as expected. Create a rule with day 31 and confirm generated entries land on month-end. Download the CSV and open it.
- [ ] **Step 3: Run `npm test && npm run build`.** Expected: all pass, the build succeeds.
- [ ] **Step 4: Commit** `feat: settings, recurring management and csv export`

---

## Deferred (spec "nice-to-have", not in this plan)

- Yearly/irregular costs spread across months
- CSV import from bank statements

Both slot into the recurring rules and transactions repos later without schema rework, except a `frequency` column on rules.
