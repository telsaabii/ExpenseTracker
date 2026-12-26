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
  /** Future-dated purchases left out of `txns` (bought wishlist items): added in full, on top of the usual spending. */
  upcomingOneOffs?: Txn[];
  plannedWishes: { priceCents: number; plannedMonth: string }[];
}

/**
 * Month-by-month cash projection. Index 0 is the rest of the current month; 1..months are full months.
 * Fixed = recurring rules on their actual due dates (a 3-monthly bill hits only in its due months);
 * variable = 3-month average of hand-logged variable spending.
 * cashStartCents covers entries up to today; entries dated later are added in their own month. Future hand-logged
 * variable expenses are part of that month's average, and raise it only when they exceed it.
 */
export function project(input: ProjectionInput): ProjectionPoint[] {
  const { today, months, txns } = input;
  const current = monthOf(today);
  const avgVar = avgVariableCents(txns, today);
  const isUsualVar = (t: Txn) => t.kind === 'expense' && t.costType === 'variable' && t.recurringRuleId == null;
  const sum = (ts: Txn[]) => ts.reduce((s, t) => s + t.amountCents, 0);
  const spentVarThisMonth = sum(txns.filter((t) => isUsualVar(t) && monthOf(t.date) === current && t.date <= today));
  const future = txns.filter((t) => t.date > today);
  const oneOffs = (input.upcomingOneOffs ?? []).filter((t) => t.date > today);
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
    const dated = future.filter((t) => monthOf(t.date) === month);
    incomeCents += sum(dated.filter((t) => t.kind === 'income'));
    fixedCents += sum(dated.filter((t) => t.kind === 'expense' && !isUsualVar(t)));
    const usualVar = i === 0 ? avgVar - spentVarThisMonth : avgVar;
    const variableCents = Math.max(0, usualVar, sum(dated.filter(isUsualVar)))
      + sum(oneOffs.filter((t) => monthOf(t.date) === month));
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
