import type { RecurringRule, Txn } from './types';
import { deriveExpense, expenseOf } from './shared';
import { avgVariableCents } from './months';
import { addMonths, clampDay, monthOf } from '@/lib/dates';

export interface ProjectionPoint {
  month: string;
  incomeCents: number; fixedCents: number; variableCents: number; wishlistCents: number;
  balanceCents: number; balanceWithWishlistCents: number; netIfSettledCents: number;
}

export interface ProjectionInput {
  today: string; cashStartCents: number; tabCents: number; months: number;
  rules: RecurringRule[]; txns: Txn[];
  plannedWishes: { priceCents: number; plannedMonth: string }[];
}

/** Cash a rule moves on its due date (+ income, − what actually leaves my account) and its brother-tab change. */
function ruleEffect(r: RecurringRule): { cash: number; tab: number } {
  if (r.kind === 'income') return { cash: r.amountCents, tab: 0 };
  const e = deriveExpense({ amountCents: r.amountCents, paidBy: r.paidBy ?? 'me', myShareCents: r.myShareCents ?? r.amountCents });
  return { cash: -e.cashOutCents, tab: e.tabDeltaCents };
}

/**
 * Month-by-month cash projection. Index 0 is the rest of the current month; 1..months are full months.
 * Fixed = recurring rules; variable = 3-month average of hand-logged variable spending.
 */
export function project(input: ProjectionInput): ProjectionPoint[] {
  const { today, months, txns } = input;
  const current = monthOf(today);
  const avgVar = avgVariableCents(txns, today);
  const loggedVarThisMonth = txns
    .filter((t) => t.kind === 'expense' && t.costType === 'variable' && t.recurringRuleId == null && monthOf(t.date) === current)
    .reduce((s, t) => s + expenseOf(t).mySpendingCents, 0);
  const active = input.rules.filter((r) => r.active);

  const points: ProjectionPoint[] = [];
  let balance = input.cashStartCents;
  let withWish = input.cashStartCents;
  let tab = input.tabCents;
  for (let i = 0; i <= months; i++) {
    const month = addMonths(current, i);
    let incomeCents = 0, fixedCents = 0;
    for (const r of active) {
      const due = clampDay(month, r.dayOfMonth);
      if (due < r.startDate || (i === 0 && due <= today)) continue;
      const { cash, tab: tabDelta } = ruleEffect(r);
      if (cash >= 0) incomeCents += cash; else fixedCents -= cash;
      tab += tabDelta;
    }
    const variableCents = i === 0 ? Math.max(0, avgVar - loggedVarThisMonth) : avgVar;
    const wishlistCents = input.plannedWishes
      .filter((w) => (i === 0 ? w.plannedMonth <= month : w.plannedMonth === month))
      .reduce((s, w) => s + w.priceCents, 0);
    const delta = incomeCents - fixedCents - variableCents;
    balance += delta;
    withWish += delta - wishlistCents;
    points.push({
      month, incomeCents, fixedCents, variableCents, wishlistCents,
      balanceCents: balance, balanceWithWishlistCents: withWish, netIfSettledCents: balance + tab,
    });
  }
  return points;
}
