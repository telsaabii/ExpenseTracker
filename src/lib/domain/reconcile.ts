import type { Balances } from './balance';
import type { Account } from './types';

/** What is really in each account; null = not checked. */
export interface ActualBalances { bankCents: number | null; cashCents: number | null; }

export interface CheckPlan {
  transfer: { from: Account; to: Account; amountCents: number } | null;
  adjustments: { account: Account; kind: 'expense' | 'income'; amountCents: number }[];
}

/**
 * The entries that make the app's balances match real life. When one account is short and the other over,
 * the matching part is most likely an unlogged withdrawal or deposit: a transfer, if `asTransfer`.
 */
export function planCheck(app: Pick<Balances, 'bankCents' | 'cashCents'>, actual: ActualBalances, asTransfer: boolean): CheckPlan {
  const gap: Record<Account, number> = {
    bank: (actual.bankCents ?? app.bankCents) - app.bankCents,
    cash: (actual.cashCents ?? app.cashCents) - app.cashCents,
  };
  let transfer: CheckPlan['transfer'] = null;
  if (asTransfer && gap.bank * gap.cash < 0) {
    const from: Account = gap.bank < 0 ? 'bank' : 'cash';
    const to: Account = from === 'bank' ? 'cash' : 'bank';
    const amountCents = Math.min(-gap[from], gap[to]);
    transfer = { from, to, amountCents };
    gap[from] += amountCents;
    gap[to] -= amountCents;
  }
  const adjustments = (['bank', 'cash'] as const)
    .filter((account) => gap[account] !== 0)
    .map((account) => ({ account, kind: gap[account] < 0 ? 'expense' as const : 'income' as const, amountCents: Math.abs(gap[account]) }));
  return { transfer, adjustments };
}
