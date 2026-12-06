import type { RecurringRule, Txn } from './types';
import { addMonths, clampDay, monthOf } from '@/lib/dates';

/** Monthly occurrence dates d with afterDate < d <= uptoDate and d >= rule.startDate, ascending. */
export function dueDates(rule: RecurringRule, afterDate: string, uptoDate: string): string[] {
  const out: string[] = [];
  const from = afterDate > rule.startDate ? afterDate : rule.startDate;
  for (let m = monthOf(from); m <= monthOf(uptoDate); m = addMonths(m, 1)) {
    const d = clampDay(m, rule.dayOfMonth);
    if (d > afterDate && d >= rule.startDate && d <= uptoDate) out.push(d);
  }
  return out;
}

export function ruleToTxn(rule: RecurringRule, date: string): Omit<Txn, 'id'> {
  const isExpense = rule.kind === 'expense';
  return {
    kind: rule.kind, date, amountCents: rule.amountCents, account: rule.account, toAccount: null,
    categoryId: isExpense ? rule.categoryId : null,
    costType: isExpense ? rule.costType : null,
    paidBy: isExpense ? rule.paidBy : null,
    myShareCents: isExpense ? rule.myShareCents : null,
    source: isExpense ? null : rule.source,
    settlementDir: null, recurringRuleId: rule.id, note: rule.name,
  };
}
