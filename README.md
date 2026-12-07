# Expense Tracker

A personal expense tracker that runs only on your machine: expenses, income, Bank/Cash balances, recurring bills (monthly or every few months), a wishlist, and a balance projection.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

**First time:** go to **Settings** and enter today's bank and cash balances, then add rent, bills and salary under **Recurring**.

## Your data

Everything is stored in one SQLite file: `data/expenses.db` (created on first run, not committed to git).

- **Back up:** copy `data/expenses.db` somewhere safe (stop the app first, or also copy the `-wal`/`-shm` files next to it).
- **Restore:** put the file back in `data/`.
- **Export:** Settings → Download CSV.
- Use a different database file: `EXPENSES_DB=/path/to/file.db npm run dev`.

## How the numbers work

- **Bills every few months** (e.g. rent every 3 months): the projection subtracts the full amount in the months it's due; the Recurring page and the dashboard's *Set aside* card spread it per month so you know how much to put aside.
- **Balance** = opening balances (Settings, as of the start of the start date) + everything dated **on or after** the start date. Older entries are history: they show in monthly views and averages but don't move your balance.
- **Projection** starts from your cash (Bank + Cash), adds recurring income, subtracts recurring bills in the months they're due, and subtracts your average variable spending over the last 3 full months.

## Development

```bash
npm test          # unit tests for all the money logic
npm run build     # production build / type check
npm run db:generate  # after editing src/lib/db/schema.ts
```
