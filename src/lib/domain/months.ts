import type { Category, Txn } from './types';
import { expenseOf } from './shared';
import { completeMonthsBefore, monthOf } from '@/lib/dates';

export interface CategoryLine { categoryId: number; name: string; spentCents: number; budgetCents: number | null; over: boolean; }
export interface MonthSummary {
  incomeCents: number; spendingCents: number; fixedCents: number; variableCents: number; netCents: number;
  byCategory: CategoryLine[];
}

const mySpending = (t: Txn) => expenseOf(t).mySpendingCents;

/** Totals for one month. Spending is always my share; transfers and settlements are excluded. History counts. */
export function monthSummary(txns: Txn[], month: string, cats: Category[]): MonthSummary {
  let incomeCents = 0, fixedCents = 0, variableCents = 0;
  const spent = new Map<number, number>();
  for (const t of txns) {
    if (monthOf(t.date) !== month) continue;
    if (t.kind === 'income') incomeCents += t.amountCents;
    if (t.kind !== 'expense') continue;
    const s = mySpending(t);
    if (t.costType === 'fixed') fixedCents += s; else variableCents += s;
    if (t.categoryId != null) spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + s);
  }
  const spendingCents = fixedCents + variableCents;
  const byCategory = [...cats]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((c) => spent.has(c.id) || c.monthlyBudgetCents != null)
    .map((c) => {
      const spentCents = spent.get(c.id) ?? 0;
      return { categoryId: c.id, name: c.name, spentCents, budgetCents: c.monthlyBudgetCents, over: c.monthlyBudgetCents != null && spentCents > c.monthlyBudgetCents };
    });
  return { incomeCents, spendingCents, fixedCents, variableCents, netCents: incomeCents - spendingCents, byCategory };
}

/**
 * Average a per-txn amount over the last 3 complete months, dividing only by the months
 * on or after the earliest transaction. 0 when there is no history in the window.
 */
function averageOverWindow(txns: Txn[], today: string, amount: (t: Txn) => number): number {
  if (txns.length === 0) return 0;
  const earliest = txns.reduce((m, t) => (t.date < m ? t.date : m), txns[0].date);
  const window = completeMonthsBefore(today, 3).filter((m) => m >= monthOf(earliest));
  if (window.length === 0) return 0;
  const inWindow = new Set(window);
  let total = 0;
  for (const t of txns) if (inWindow.has(monthOf(t.date))) total += amount(t);
  return Math.round(total / window.length);
}

/** Average monthly variable spending that I logged by hand (recurring entries excluded). */
export function avgVariableCents(txns: Txn[], today: string): number {
  return averageOverWindow(txns, today, (t) =>
    t.kind === 'expense' && t.costType === 'variable' && t.recurringRuleId == null ? mySpending(t) : 0);
}

export function avgMonthlySpendingCents(txns: Txn[], today: string): number {
  return averageOverWindow(txns, today, (t) => (t.kind === 'expense' ? mySpending(t) : 0));
}

/** Average monthly income − my spending. */
export function savingsRateCents(txns: Txn[], today: string): number {
  return averageOverWindow(txns, today, (t) =>
    t.kind === 'income' ? t.amountCents : t.kind === 'expense' ? -mySpending(t) : 0);
}
