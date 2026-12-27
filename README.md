# Expense Tracker

A personal finance app that runs **only on your own computer**. It tracks:

- your daily spending, sorted into categories and marked fixed or variable
- your income and where it comes from
- your Bank and Cash balances
- recurring bills and income, monthly or every few months (for example rent every 3 months)
- a wishlist, showing what each item would do to your balance and how long until you can afford it
- a projection of your balance for the next N months at your current rate of spending

There are no accounts, no cloud and no internet connection. Everything is stored in one file on your machine.

---

## 1. Install and run

You need **Node.js 22 or newer** (it's tested on Node 24) and git.

```bash
git clone https://github.com/telsaabii/ExpenseTracker.git
cd ExpenseTracker
npm install
npm run dev
```

Open **http://localhost:3000**. To stop the app, press `Ctrl+C` in the terminal.

The first run creates your database at `data/expenses.db` with a default list of categories.

### Updating to a newer version

```bash
git pull
npm install
npm run dev
```

Database changes are applied automatically when the app starts, and your data is kept. Back up `data/expenses.db` before updating, just in case (see section 5).

---

## 2. First-time setup (5 minutes)

1. **Settings.** Set the **Start date**, usually today, and enter what you had in your **Bank** and in your **Cash** wallet at the **start** of that day.
   - Anything you log from that date on changes your balance.
   - Entries dated before it are history. They show in monthly views and averages but don't change your balance.
2. **Recurring.** Add things that repeat:
   - Income, for example Salary on the 1st of every month.
   - Bills, for example rent, internet or the gym. Choose how often each repeats: **every month, every 2, 3 or 6 months, or every year**. For rent of $975 every 3 months from January 1, set the amount to 975, "Repeats" to every 3 months, the day to 1 and the first payment to January 1.
   - Each one is added to Transactions automatically when it's due.
3. **Settings → Categories** (optional). Rename or add categories, choose whether each defaults to fixed or variable, and set a **monthly budget** if you want a warning when you go over.

---

## 3. Daily use

### Transactions
Your log of everything, one month at a time (use ← → to change month).

| Entry type | When to use it | Effect on balance |
|---|---|---|
| **Expense** | You spent money | Subtracted from Bank or Cash ("Paid from") |
| **Income** | Money came in | Added to Bank or Cash |
| **Transfer** | Moving your own money, such as an ATM withdrawal (Bank → Cash) | Moves between accounts; not counted as spending or income |

- **Fixed vs variable:** each category fills this in for you, and you can change it. Fixed covers rent, subscriptions and the gym. Variable covers food, transport and going out.
- The form starts with **Bank** selected. For cash spending, switch "Paid from" to **Cash**.
- **Edit** fixes an entry, for example when this month's electricity bill differs from the usual amount. **Delete** removes it.
- **Sort** the list by clicking a column heading (Date, What, Account or Amount); click it again to reverse the order. Amount sorts by size, whether the money came in or went out.
- ↻ marks entries created from a recurring rule. 🕘 marks history, meaning entries before your start date.
- Each month shows income, spending (fixed and variable), net, and spending per category with budget bars.

### Dashboard
- **Bank, Cash and Total**, plus about how many months of spending your total would cover.
- **Set aside for upcoming bills:** for a bill paid every few months, how much to put aside each month and how much should be ready by the end of this month.
- **This month vs last month**, and any categories over budget.
- **Check my balance:** when your real balance doesn't match the app, enter what you actually have in Bank and Cash. The gap is saved as an expense in the **Untracked** category (created the first time), so forgotten small purchases still count as spending. If one account is short and the other is over, it suggests a forgotten withdrawal or deposit instead. Extra money is saved as Untracked income.
- A 6-month projection chart.

### Wishlist
Add things you want, with a price, a priority and optionally a "want it by" date and a link. If you don't know the exact price, fill in **Up to** as well to give a range (e.g. 800 to 1,200); everything below, the wishlist total and the projection then plan on the top of the range. For each item you see:
- your balance if you bought it today
- **when you can afford it** at your current savings rate (the average over the last 3 full months). If you've set an emergency buffer in Settings, it's kept untouched.
- how much to save per month to have it by your target date
- **Plan:** pick a month to include the purchase in the projection.
- **Mark bought:** records it as an expense and moves it to the *Bought* list. An item with a price range asks what you actually paid first. If you later edit that expense, the Bought list shows the edited amount.

### Projection
Choose how many months ahead to look, tick wishlist items to see the effect of buying them, and compare the two lines. A table below breaks down every month.

---

## 4. How the numbers are calculated

- **Balance** = your Settings balances + everything dated **on or after** the start date, up to today. Entries dated in the future show in their month on the Transactions page and start counting on their date.
- **Projection, month by month:**
  - It starts from your current Bank + Cash.
  - **plus** recurring income in the months it's due
  - **minus** recurring bills in the months they're **actually due**. A bill paid every 3 months hits your balance only every third month.
  - **minus** your average **variable** spending: what you logged by hand over the last 3 full months, not counting recurring entries or wishlist purchases.
  - Entries you've dated in the future count in their month. A future variable expense is treated as part of that month's average, and only raises it if it's larger.
  - The current month counts only what's still to come: bills not yet due, and variable spending above what you've already logged this month.
- **Set-aside amount** for a bill every N months = amount ÷ N per month, saved in the N months before it's due. For example $975 every 3 months means $325 a month, with all $975 ready by the end of the month before it's due.
- **Savings rate** (used by the wishlist) = average of income − spending over the last 3 full months, not counting wishlist purchases.

---

## 5. Your data

- All your data is in **`data/expenses.db`**. That folder is excluded from git, so pushing never uploads it.
- **Back up:** stop the app, then copy `data/expenses.db` somewhere safe. If the app is still running, also copy `expenses.db-wal` and `expenses.db-shm` next to it.
- **Restore:** stop the app, put the file back in `data/`, and start it again.
- **Export:** Settings → **Download CSV** gives you every transaction as a spreadsheet.
- **Use a different database file:** `EXPENSES_DB=/path/to/other.db npm run dev`. This is handy for trying things out without touching your real data.

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| A red error box or blank page after updating | Stop the app (`Ctrl+C`) and run `npm install` then `npm run dev` again. |
| Port 3000 already in use | `npm run dev -- -p 3001` and open http://localhost:3001 |
| Balance looks wrong | Check the start date and balances in Settings, and check each entry's account (Bank or Cash). Don't move the start date to fix a drift; use **Check my balance** on the Dashboard instead. |
| A recurring bill didn't appear | It's added when its day arrives, the next time you open the app. Check that it isn't paused and that its first payment date has passed. |
| `npm install` fails | Make sure `node -v` shows 22 or newer. |

---

## For developers and coding agents

See **[AGENTS.md](AGENTS.md)** for the architecture, conventions, database migrations and testing. The original design is in `docs/superpowers/specs/`, but parts of it are now out of date: AGENTS.md lists what changed since.

```bash
npm test             # unit and component tests (Vitest)
npm run build        # production build + type check
npm run lint
```
