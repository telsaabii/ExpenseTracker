# Expense Tracker

A personal expense tracker that runs only on your machine: expenses (including bills shared with your brother), income, Bank/Cash balances, recurring bills, a wishlist, and a balance projection.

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

- **Shared bills:** every expense has a total, who paid (me / brother / split) and my share. *My spending* is always my share; the difference between what I paid and my share goes on the **brother tab**. "Brother payback" entries settle it.
- **Balance** = opening balances (Settings, as of the start of the start date) + everything dated **on or after** the start date. Older entries are history: they show in monthly views and averages but don't move your balance.
- **Projection** starts from your cash (Bank + Cash), adds recurring income, subtracts recurring bills (what you actually pay), and subtracts your average variable spending over the last 3 full months.

## Development

```bash
npm test          # unit tests for all the money logic
npm run build     # production build / type check
npm run db:generate  # after editing src/lib/db/schema.ts
```
