import type { Category, Txn } from './types';

export type SortKey = 'date' | 'what' | 'account' | 'amount';
export type SortDir = 'asc' | 'desc';

/** The name an entry is listed under: its category, income source, or transfer direction. */
export function txnLabel(t: Txn, cats: Category[]): string {
  if (t.kind === 'expense') return cats.find((c) => c.id === t.categoryId)?.name ?? 'Expense';
  if (t.kind === 'income') return t.source ?? 'Income';
  return `Transfer ${t.account} → ${t.toAccount}`;
}

/** Sorted copy. Amounts compare by size, ignoring in/out; ties are listed newest first. */
export function sortTxns(txns: Txn[], cats: Category[], key: SortKey, dir: SortDir): Txn[] {
  const byDate = (a: Txn, b: Txn) => a.date.localeCompare(b.date) || a.id - b.id;
  const compare: Record<SortKey, (a: Txn, b: Txn) => number> = {
    date: byDate,
    what: (a, b) => txnLabel(a, cats).localeCompare(txnLabel(b, cats), undefined, { sensitivity: 'base' }),
    account: (a, b) => a.account.localeCompare(b.account),
    amount: (a, b) => a.amountCents - b.amountCents,
  };
  const sign = dir === 'asc' ? 1 : -1;
  return [...txns].sort((a, b) => sign * compare[key](a, b) || byDate(b, a));
}
