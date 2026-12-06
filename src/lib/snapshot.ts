import type { AppDb } from '@/lib/db/client';
import { getSettings } from '@/lib/repo/settings';
import { listTxns } from '@/lib/repo/transactions';
import { computeBalances } from '@/lib/domain/balance';
import { savingsRateCents, avgMonthlySpendingCents } from '@/lib/domain/months';

/** Everything the dashboard, wishlist and projection need about "where I stand now". */
export function snapshot(db: AppDb, today: string) {
  const settings = getSettings(db);
  const txns = listTxns(db);
  const balances = computeBalances(settings, txns);
  return {
    settings, txns, balances,
    savingsRateCents: savingsRateCents(txns, today),
    avgSpendingCents: avgMonthlySpendingCents(txns, today),
  };
}
