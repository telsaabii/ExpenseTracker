import type { RecurringRule, Txn } from './types';
import { avgVariableCents } from './months';
import { dueDates } from './recurring';
import { addMonths, lastDayOfMonth, monthOf } from '@/lib/dates';

export interface ProjectionPoint {
  month: string;
  incomeCents: number; fixedCents: number; variableCents: number; wishlistCents: number;
  balanceCents: number; balanceWithWishlistCents: number;
}

export interface ProjectionInput {
  today: string; cashStartCents: number; months: number;
  rules: RecurringRule[]; txns: Txn[];
  plannedWishes: { priceCents: number; plannedMonth: string }[];
}

/**
 * Month-by-month cash projection. Index 0 is the rest of the current month; 1..months are full months.
 * Fixed = recurring rules on their actual due dates (a 3-monthly bill hits only in its due months);
 * variable = 3-month average of hand-logged variable spending.
 */
export function project(input: ProjectionInput): ProjectionPoint[] {
  const { today, months, txns } = input;
  const current = monthOf(today);
  const avgVar = avgVariableCents(txns, today);
  const loggedVarThisMonth = txns
    .filter((t) => t.kind === 'expense' && t.costType === 'variable' && t.recurringRuleId == null && monthOf(t.date) === current)
    .reduce((s, t) => s + t.amountCents, 0);
  const active = input.rules.filter((r) => r.active);

  const points: ProjectionPoint[] = [];
  let balance = input.cashStartCents;
  let withWish = input.cashStartCents;
  for (let i = 0; i <= months; i++) {
    const month = addMonths(current, i);
    const from = i === 0 ? today : `${addMonths(month, -1)}-${lastDayOfMonth(addMonths(month, -1))}`;
    const to = `${month}-${lastDayOfMonth(month)}`;
    let incomeCents = 0, fixedCents = 0;
    for (const r of active) {
      const n = dueDates(r, from, to).length;
      if (r.kind === 'income') incomeCents += n * r.amountCents; else fixedCents += n * r.amountCents;
    }
    const variableCents = i === 0 ? Math.max(0, avgVar - loggedVarThisMonth) : avgVar;
    const wishlistCents = input.plannedWishes
      .filter((w) => (i === 0 ? w.plannedMonth <= month : w.plannedMonth === month))
      .reduce((s, w) => s + w.priceCents, 0);
    const delta = incomeCents - fixedCents - variableCents;
    balance += delta;
    withWish += delta - wishlistCents;
    points.push({ month, incomeCents, fixedCents, variableCents, wishlistCents, balanceCents: balance, balanceWithWishlistCents: withWish });
  }
  return points;
}
