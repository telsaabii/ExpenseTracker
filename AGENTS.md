<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Expense Tracker: guide for coding agents

A single-user personal finance app that runs on localhost. The user-facing guide is in `README.md`. Read this file before changing code.

## Stack
- **Next.js 16** (App Router, TypeScript, `src/` dir) with **`cacheComponents: true`** (see "Rendering" below). Read the relevant pages in `node_modules/next/dist/docs/` before using a Next API.
- **SQLite** via `better-sqlite3` + **Drizzle ORM** (`drizzle-kit` for migrations).
- **Tailwind CSS v4**, **Recharts** (client components only).
- **Vitest**: `node` environment by default; component tests opt into jsdom with `// @vitest-environment jsdom` and use React Testing Library.

## Commands
```bash
npm run dev          # http://localhost:3000 (uses data/expenses.db)
npm test             # all tests: must stay green
npx tsc --noEmit     # type check
npm run build        # production build
npm run db:generate  # generate a migration after editing src/lib/db/schema.ts (see Migrations)
```

## Layout: where things live
```
src/lib/money.ts        parseMoney (string → integer cents | null), formatMoney, centsToInput
src/lib/dates.ts        local-date helpers: todayLocal, monthOf, addMonths, clampDay, prevDay, monthsBetween…
src/lib/domain/         PURE money logic: no DB, no React. Unit-tested.
  types.ts              Txn, RecurringRule, Settings, Category, WishItem
  balance.ts            computeBalances(settings, txns)
  months.ts             monthSummary, avgVariableCents, avgMonthlySpendingCents, savingsRateCents
  recurring.ts          dueDates, nextDueDate, monthlyEquivalentCents, setAsideStatus, ruleToTxn
  projection.ts         project(): month-by-month cash projection
  reconcile.ts          planCheck(): entries that make app balances match real ones
  sort.ts               sortTxns, txnLabel: ordering for the Transactions table
  wishlist.ts           planCents, wishlistStats, paidCents
src/lib/db/             schema.ts (Drizzle tables), client.ts (createDb/getDb, runs migrations + seed), seed.ts
src/lib/repo/           thin DB read/write per table; maps rows ↔ domain types
src/lib/forms.ts        parseTxnForm / parseRuleForm / parseWishForm: FormData → validated object or field errors
src/lib/snapshot.ts     "where I stand now": settings, txns, trendTxns, balances, savings rate
src/lib/server.ts       loadDb(): per-request DB access for Server Components (see Rendering)
src/app/<page>/         page.tsx (Server Component) + actions.ts ('use server') + client form components
src/components/         Nav, ui.tsx (Card/Stat/Money…), ProjectionChart, MonthPicker, useSubmit
drizzle/                generated SQL migrations + meta snapshots (committed)
tests/                  mirrors src/lib; tests/helpers.ts has a txn() builder
```

## Rules that must hold (the money model)
- **Money is integer cents everywhere** (DB columns, domain functions). Convert only at the edges with `parseMoney` / `formatMoney` / `centsToInput`. Never store floats.
- **Dates are local `YYYY-MM-DD` strings; months are `YYYY-MM`.** Use `todayLocal()`, never `new Date().toISOString()` (that's UTC and can shift the day).
- **Personal finances only.** An expense's `amountCents` is what the user paid; it is their spending. There is **no** shared-bill or brother-tab concept anymore (removed on purpose at the owner's request; don't reintroduce it).
- **Balance** = `settings.bankOpeningCents` / `cashOpeningCents` (as of the **start** of `settings.startDate`) + every txn dated **on or after** `startDate`. Earlier txns are *history*: they count in monthly views and averages but never move balances. `snapshot().balances` ("now") also leaves out txns dated after today; `monthBalances` keeps them, so don't move that cutoff into `computeBalances`.
- **Txn kinds:** `expense` (−account), `income` (+account), `transfer` (account → toAccount, not spending).
- **Recurring rules** repeat every `intervalMonths` (1 = monthly) on `dayOfMonth` (clamped to the month's last day), with due months counted from `startDate`'s month. `generateDue(db, today)` posts missing occurrences up to today and sets `lastGeneratedDate = today`; together with the unique index `(recurring_rule_id, date)` this makes generation idempotent and means **a deleted generated entry never comes back**. Generated txns carry `recurringRuleId`.
- **Projection** (`project`): starts from cash (Bank + Cash); income and bills are applied on their **actual due dates** (a 3-monthly bill hits only every 3rd month); variable = average over the last 3 full months of **hand-logged** variable expenses (`recurringRuleId == null`), excluding wishlist purchases (`snapshot().trendTxns`). Txns dated after today are added in their month: hand-logged variable ones count within the average (raising it only if larger), the rest in full, including future-dated wishlist purchases (`upcomingOneOffs`). Month 0 = rest of the current month.
- **Balance check** (`planCheck`, `saveBalanceCheck`): the gap between real and app balances becomes ordinary txns dated today: variable expenses in the "Untracked" category (found by name, created on first use), a transfer when one account is short and the other over, or "Untracked" income. The gap is recomputed from `snapshot().balances` on save, so it's idempotent.
- **Wishlist:** an item's `priceCents` is its price, or the low end of a range when `priceMaxCents` is set. Every calculation (affordability, totals, projection) uses `planCents(item)`, the top of the range; never read `priceCents` directly for planning. `markBought` creates an expense (of `amountCents` when given, else `planCents`) and sets `boughtTxnId` (idempotent: a second call returns the same txn). Bought items display `paidCents()` (the linked expense's amount, which the user may have edited).

## Rendering (Next 16 + cacheComponents)
- Synchronous SQLite reads in Server Components must happen at request time: every page renders an async inner component inside `<Suspense>` and calls **`await loadDb()`** (it calls `connection()` and runs `generateDue`). A new page that reads the DB must follow this pattern.
- Route handlers that read the DB call `await connection()` first (see `src/app/api/export/route.ts`).
- Writes go through **server actions** in `actions.ts`, then `revalidatePath('/', 'layout')`.
- Client forms use `useActionState` + **`useSubmit`** (`src/components/useSubmit.ts`) via `onSubmit`, **not** `<form action={fn}>`. React resets uncontrolled fields after every function-action submit, even when the action returns validation errors, which silently loses user input. Successful saves reset the form by remounting it with `key={state.savedAt}`.
- Conditionally swapped inputs in the same slot need distinct `key`s (otherwise React warns about switching between controlled and uncontrolled inputs).
- No `next/font/google` and no external network calls: the app must work offline.

## Migrations
1. Edit `src/lib/db/schema.ts` (and `src/lib/domain/types.ts` to match).
2. `npm run db:generate`. drizzle-kit may ask interactive rename-vs-create questions and fails without a TTY; run it in a real terminal (or under `script -q /dev/null …`).
3. **Review the generated SQL.** If columns are dropped or meanings change, prepend data-preserving `UPDATE` statements (separated by `--> statement-breakpoint`) so existing users' balances don't change. See `drizzle/0001_*.sql` for an example.
4. Test the migration on a **copy** of a real database before relying on it. Migrations run automatically in `createDb()` on app start.

## Testing conventions
- Work test-first: write the failing test, watch it fail, then implement. Domain logic gets unit tests with hand-computed expected values.
- DB tests use `createDb(':memory:')` (runs migrations and seed).
- Form/component tests: jsdom + Testing Library, mocking the `actions` module with `vi.mock`.
- **Never point tests or experiments at the user's `data/expenses.db`.** Use `:memory:` or `EXPENSES_DB=/tmp/whatever.db npm run dev` for manual checks.

## Privacy
- `data/` (the database and backups) is gitignored; never commit it or add personal data to the repo.

## Differences from the original design doc (`docs/superpowers/specs/2026-12-06-expense-tracker-design.md`)
- Shared bills, `paidBy` / `myShare`, settlements, the brother tab, net position and the "if settled" line were **removed** (owner request, 2026-12-07).
- Settings balances are as of the **start** of the start date (was: end of day).
- Recurring rules gained `intervalMonths` and a dashboard "Set aside for upcoming bills" card.
- Deferred ideas: CSV import, delete confirmations, stricter date validation (e.g. rejecting 2026-02-31).
