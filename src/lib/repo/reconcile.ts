import type { AppDb } from '@/lib/db/client';
import { planCheck, type ActualBalances } from '@/lib/domain/reconcile';
import { listCategories, upsertCategory } from '@/lib/repo/categories';
import { createTxn, type NewTxn } from '@/lib/repo/transactions';
import { snapshot } from '@/lib/snapshot';

const UNTRACKED = 'Untracked';

/** The Untracked category's id, creating it on first use. */
function untrackedCategoryId(db: AppDb): number {
  const find = () => listCategories(db).find((c) => c.name.toLowerCase() === UNTRACKED.toLowerCase())?.id;
  const existing = find();
  if (existing) return existing;
  upsertCategory(db, { name: UNTRACKED, defaultCostType: 'variable', monthlyBudgetCents: null });
  return find()!;
}

/** Logs the gap between the app's balances and real life, dated today. Uses current balances, so saving twice adds nothing. */
export function saveBalanceCheck(db: AppDb, actual: ActualBalances, asTransfer: boolean, today: string): void {
  db.transaction(() => {
    const { transfer, adjustments } = planCheck(snapshot(db, today).balances, actual, asTransfer);
    const base: Omit<NewTxn, 'kind' | 'amountCents' | 'account'> = {
      date: today, toAccount: null, categoryId: null, costType: null, source: null, recurringRuleId: null, note: 'Balance check',
    };
    if (transfer) createTxn(db, { ...base, kind: 'transfer', amountCents: transfer.amountCents, account: transfer.from, toAccount: transfer.to });
    for (const a of adjustments) {
      createTxn(db, a.kind === 'expense'
        ? { ...base, ...a, categoryId: untrackedCategoryId(db), costType: 'variable' }
        : { ...base, ...a, source: UNTRACKED });
    }
  });
}
