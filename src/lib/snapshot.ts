import type { AppDb } from '@/lib/db/client';
import { getSettings } from '@/lib/repo/settings';
import { listTxns } from '@/lib/repo/transactions';
import { listWishes } from '@/lib/repo/wishlist';
import { computeBalances } from '@/lib/domain/balance';
import { savingsRateCents, avgMonthlySpendingCents } from '@/lib/domain/months';

/** Everything the dashboard, wishlist and projection need about "where I stand now". */
export function snapshot(db: AppDb, today: string) {
  const settings = getSettings(db);
  const txns = listTxns(db);
  // Entries dated after today haven't happened yet: they wait for their date (the projection adds them in their month).
  const balances = computeBalances(settings, txns.filter((t) => t.date <= today));
  // Wishlist purchases are one-offs: they hit cash, but shouldn't inflate the "usual spending" trends.
  const oneOffIds = new Set(listWishes(db).map((w) => w.boughtTxnId).filter((x): x is number => x != null));
  const trendTxns = txns.filter((t) => !oneOffIds.has(t.id));
  const upcomingOneOffs = txns.filter((t) => oneOffIds.has(t.id) && t.date > today);
  return {
    settings, txns, trendTxns, upcomingOneOffs, balances,
    savingsRateCents: savingsRateCents(trendTxns, today),
    avgSpendingCents: avgMonthlySpendingCents(trendTxns, today),
  };
}
