import { describe, it, expect } from 'vitest';
import { avgVariableCents, monthSummary, savingsRateCents, avgMonthlySpendingCents } from '@/lib/domain/months';
import type { Category } from '@/lib/domain/types';
import { txn } from './helpers';

const v = (date: string, cents: number, recurringRuleId: number | null = null) =>
  txn({ kind: 'expense', date, amountCents: cents, costType: 'variable', paidBy: 'me', myShareCents: cents, recurringRuleId });

describe('avgVariableCents', () => {
  it('averages non-recurring variable spending over the last 3 complete months', () => {
    const txns = [v('2026-09-10', 30000), v('2026-10-10', 60000), v('2026-11-10', 30000), v('2026-11-01', 99999, 7), v('2026-12-02', 5000)];
    expect(avgVariableCents(txns, '2026-12-06')).toBe(40000);
  });
  it('divides only by months since the earliest entry', () => {
    expect(avgVariableCents([v('2026-11-10', 30000)], '2026-12-06')).toBe(30000);
  });
  it('is 0 with no history', () => {
    expect(avgVariableCents([], '2026-12-06')).toBe(0);
  });
});

describe('savingsRateCents / avgMonthlySpendingCents', () => {
  it('averages income minus my spending', () => {
    const txns = [
      txn({ kind: 'income', date: '2026-11-25', amountCents: 300000 }),
      txn({ kind: 'expense', date: '2026-11-01', amountCents: 120000, paidBy: 'me', myShareCents: 60000, costType: 'fixed' }),
    ];
    expect(avgMonthlySpendingCents(txns, '2026-12-06')).toBe(60000);
    expect(savingsRateCents(txns, '2026-12-06')).toBe(240000);
    expect(savingsRateCents([], '2026-12-06')).toBe(0);
  });
});

describe('monthSummary', () => {
  it('uses my share for spending and flags categories over budget', () => {
    const cats: Category[] = [
      { id: 1, name: 'Rent', defaultCostType: 'fixed', monthlyBudgetCents: null, sortOrder: 0 },
      { id: 2, name: 'Groceries', defaultCostType: 'variable', monthlyBudgetCents: 4000, sortOrder: 1 },
    ];
    const txns = [
      txn({ kind: 'expense', date: '2026-12-01', amountCents: 120000, paidBy: 'me', myShareCents: 60000, costType: 'fixed', categoryId: 1 }),
      txn({ kind: 'expense', date: '2026-12-03', amountCents: 5000, paidBy: 'me', myShareCents: 5000, costType: 'variable', categoryId: 2 }),
      txn({ kind: 'income', date: '2026-12-05', amountCents: 300000 }),
      txn({ kind: 'transfer', date: '2026-12-05', amountCents: 2000, toAccount: 'cash' }),
      txn({ kind: 'income', date: '2026-11-05', amountCents: 1 }),
    ];
    const s = monthSummary(txns, '2026-12', cats);
    expect(s).toMatchObject({ incomeCents: 300000, spendingCents: 65000, fixedCents: 60000, variableCents: 5000, netCents: 235000 });
    expect(s.byCategory.find((c) => c.name === 'Groceries')).toMatchObject({ spentCents: 5000, budgetCents: 4000, over: true });
    expect(s.byCategory.find((c) => c.name === 'Rent')).toMatchObject({ spentCents: 60000, over: false });
  });
});
