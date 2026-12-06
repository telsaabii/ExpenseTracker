import type { PaidBy } from './types';

export interface ExpenseEffect {
  /** What counts as my spending (always my share). */
  mySpendingCents: number;
  /** What actually left my account. */
  cashOutCents: number;
  /** Change to the brother tab; positive = brother owes me more. */
  tabDeltaCents: number;
}

export function deriveExpense(e: { amountCents: number; paidBy: PaidBy; myShareCents: number }): ExpenseEffect {
  const cashOutCents = e.paidBy === 'me' ? e.amountCents : e.paidBy === 'brother' ? 0 : e.myShareCents;
  return { mySpendingCents: e.myShareCents, cashOutCents, tabDeltaCents: cashOutCents - e.myShareCents };
}

export function defaultMyShare(totalCents: number, shared: boolean): number {
  return shared ? Math.round(totalCents / 2) : totalCents;
}

/** Returns an error message, or null when the share is valid. */
export function validateShare(totalCents: number, myShareCents: number): string | null {
  if (!Number.isInteger(myShareCents) || myShareCents < 0) return 'Your share cannot be negative.';
  if (myShareCents > totalCents) return 'Your share cannot be more than the total.';
  return null;
}

/** Expense fields from a Txn row, defaulting to a personal expense I paid. */
export function expenseOf(t: { amountCents: number; paidBy: PaidBy | null; myShareCents: number | null }): ExpenseEffect {
  return deriveExpense({
    amountCents: t.amountCents,
    paidBy: t.paidBy ?? 'me',
    myShareCents: t.myShareCents ?? t.amountCents,
  });
}
