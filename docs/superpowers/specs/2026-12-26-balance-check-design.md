# Check my balance (untracked spending)

**Why:** real balances drift from the app because small purchases go unlogged. The owner wants the gap recorded as spending without remembering each one.

**Design:** a Dashboard card shows what the app says for Bank and Cash and asks for the real amounts.
- Less than expected: one variable expense per account, dated today, in the "Untracked" category (created on first use).
- One account short and the other over: the matching part is suggested as a transfer (a withdrawal or deposit that wasn't logged); the owner can untick it.
- More than expected: income with source "Untracked", with a hint to look for a missed or wrong entry first.
- A blank field means that account isn't being checked.
- The server recomputes the gap from current balances when saving, so saving twice adds nothing.

**Approaches considered:** resetting the balance silently (simpler, but hides the spending); a separate page (easier to overlook). Chosen: normal entries from a Dashboard card, so totals, averages and the projection include them and no migration is needed.
