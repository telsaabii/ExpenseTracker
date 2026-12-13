import type { Settings, Txn } from './types';
import { monthOf } from '@/lib/dates';

export interface Balances { bankCents: number; cashCents: number; cashTotalCents: number; }

/** Balances from openings (as of the start of settings.startDate) plus every movement dated on or after it. Earlier entries are history. */
export function computeBalances(s: Settings, txns: Txn[]): Balances {
  const acct = { bank: s.bankOpeningCents, cash: s.cashOpeningCents };
  for (const t of txns) {
    if (t.date < s.startDate) continue;
    if (t.kind === 'expense') acct[t.account] -= t.amountCents;
    else if (t.kind === 'income') acct[t.account] += t.amountCents;
    else {
      acct[t.account] -= t.amountCents;
      if (t.toAccount) acct[t.toAccount] += t.amountCents;
    }
  }
  return { bankCents: acct.bank, cashCents: acct.cash, cashTotalCents: acct.bank + acct.cash };
}

export interface MonthBalances { start: Balances | null; end: Balances | null; }

/**
 * Balances at the start and end of a month (YYYY-MM). Months before the start month have none:
 * their entries are history. The start month begins from the opening balances.
 */
export function monthBalances(s: Settings, txns: Txn[], month: string): MonthBalances {
  if (month < monthOf(s.startDate)) return { start: null, end: null };
  return {
    start: computeBalances(s, txns.filter((t) => t.date < `${month}-01`)),
    end: computeBalances(s, txns.filter((t) => monthOf(t.date) <= month)),
  };
}
