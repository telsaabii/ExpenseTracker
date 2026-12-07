import type { RecurringRule, Txn } from './types';
import { addMonths, clampDay, monthOf, monthsBetween } from '@/lib/dates';

const interval = (r: RecurringRule) => Math.max(1, r.intervalMonths || 1);

/** Every due date d with afterDate < d <= uptoDate and d >= startDate, ascending. Due months step by intervalMonths from the start month. */
export function dueDates(rule: RecurringRule, afterDate: string, uptoDate: string): string[] {
  const out: string[] = [];
  const step = interval(rule);
  let m = monthOf(rule.startDate);
  // Jump close to afterDate instead of walking from a very old start month.
  const from = monthOf(afterDate);
  if (from > m) m = addMonths(m, Math.floor(monthsBetween(m, from) / step) * step);
  for (; m <= monthOf(uptoDate); m = addMonths(m, step)) {
    const d = clampDay(m, rule.dayOfMonth);
    if (d > afterDate && d >= rule.startDate && d <= uptoDate) out.push(d);
  }
  return out;
}

/** The first due date on or after `today`. */
export function nextDueDate(rule: RecurringRule, today: string): string {
  const step = interval(rule);
  let m = monthOf(rule.startDate);
  const cur = monthOf(today);
  if (cur > m) m = addMonths(m, Math.floor(monthsBetween(m, cur) / step) * step);
  for (;; m = addMonths(m, step)) {
    const d = clampDay(m, rule.dayOfMonth);
    if (d >= today && d >= rule.startDate) return d;
  }
}

/** The amount spread evenly per month (e.g. 975 every 3 months → 325). */
export function monthlyEquivalentCents(rule: RecurringRule): number {
  return Math.round(rule.amountCents / interval(rule));
}

export interface SetAside { dueDate: string; targetCents: number; perMonthCents: number; byEndOfThisMonthCents: number; }

/**
 * For a bill paid every N months: you save 1/N in each of the N months before the due month,
 * so the full amount is ready when it's due. Returns how much should be put aside by the end of this month.
 */
export function setAsideStatus(rule: RecurringRule, today: string): SetAside {
  const step = interval(rule);
  const dueDate = nextDueDate(rule, today);
  const firstSavingMonth = addMonths(monthOf(dueDate), -step);
  const monthsSaved = Math.min(step, Math.max(0, monthsBetween(firstSavingMonth, monthOf(today)) + 1));
  const perMonthCents = monthlyEquivalentCents(rule);
  const byEndOfThisMonthCents = monthsSaved === step ? rule.amountCents : perMonthCents * monthsSaved;
  return { dueDate, targetCents: rule.amountCents, perMonthCents, byEndOfThisMonthCents };
}

export function ruleToTxn(rule: RecurringRule, date: string): Omit<Txn, 'id'> {
  const isExpense = rule.kind === 'expense';
  return {
    kind: rule.kind, date, amountCents: rule.amountCents, account: rule.account, toAccount: null,
    categoryId: isExpense ? rule.categoryId : null,
    costType: isExpense ? rule.costType : null,
    source: isExpense ? null : rule.source,
    recurringRuleId: rule.id, note: rule.name,
  };
}
