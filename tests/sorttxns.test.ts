import { describe, expect, it } from 'vitest';
import { sortTxns, txnLabel } from '@/lib/domain/sort';
import type { Category } from '@/lib/domain/types';
import { txn } from './helpers';

const cats: Category[] = [
  { id: 1, name: 'Groceries', defaultCostType: 'variable', monthlyBudgetCents: null, sortOrder: 0 },
  { id: 2, name: 'eating out', defaultCostType: 'variable', monthlyBudgetCents: null, sortOrder: 1 },
];
// Newest first, as listTxns returns them.
const txns = [
  txn({ id: 4, kind: 'income', date: '2026-03-20', amountCents: 9000, source: 'Salary' }),
  txn({ id: 3, kind: 'expense', date: '2026-03-10', amountCents: 500, categoryId: 1, account: 'cash' }),
  txn({ id: 2, kind: 'expense', date: '2026-03-10', amountCents: 12000, categoryId: 2 }),
  txn({ id: 1, kind: 'transfer', date: '2026-03-01', amountCents: 500, toAccount: 'cash' }),
];
const ids = (...args: [Parameters<typeof sortTxns>[2], Parameters<typeof sortTxns>[3]]) =>
  sortTxns(txns, cats, ...args).map((t) => t.id);

describe('sortTxns', () => {
  it('sorts by date, with same-day entries in entry order', () => {
    expect(ids('date', 'desc')).toEqual([4, 3, 2, 1]);
    expect(ids('date', 'asc')).toEqual([1, 2, 3, 4]);
  });
  it('sorts by size of amount whatever the kind, ties newest first', () => {
    expect(ids('amount', 'desc')).toEqual([2, 4, 3, 1]);
    expect(ids('amount', 'asc')).toEqual([3, 1, 4, 2]);
  });
  it('sorts by displayed name, ignoring case', () => {
    expect(ids('what', 'asc')).toEqual([2, 3, 4, 1]);
    expect(ids('what', 'desc')).toEqual([1, 4, 3, 2]);
  });
  it('sorts by account, ties newest first', () => {
    expect(ids('account', 'asc')).toEqual([4, 2, 1, 3]);
    expect(ids('account', 'desc')).toEqual([3, 4, 2, 1]);
  });
  it('does not change the input', () => {
    ids('amount', 'asc');
    expect(txns.map((t) => t.id)).toEqual([4, 3, 2, 1]);
  });
});

it('txnLabel names an entry the way the table shows it', () => {
  expect(txns.map((t) => txnLabel(t, cats))).toEqual(['Salary', 'Groceries', 'eating out', 'Transfer bank → cash']);
  expect(txnLabel(txn({ kind: 'expense', date: '2026-03-01', amountCents: 1 }), cats)).toBe('Expense');
  expect(txnLabel(txn({ kind: 'income', date: '2026-03-01', amountCents: 1 }), cats)).toBe('Income');
});
