import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { dueDates, ruleToTxn } from '@/lib/domain/recurring';
import { generateDue, createRule } from '@/lib/repo/recurring';
import { listTxns, deleteTxn } from '@/lib/repo/transactions';
import { createDb } from '@/lib/db/client';
import { settings } from '@/lib/db/schema';
import type { RecurringRule } from '@/lib/domain/types';

const base: RecurringRule = {
  id: 1, kind: 'expense', name: 'Rent', amountCents: 120000, account: 'bank', categoryId: 1,
  costType: 'fixed', source: null, dayOfMonth: 31, intervalMonths: 1,
  startDate: '2027-01-01', active: true, lastGeneratedDate: null,
};

describe('dueDates', () => {
  it('lands day-31 rules on the last day of shorter months', () => {
    expect(dueDates(base, '2027-01-15', '2027-03-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('every 3 months lands on the start month and every third month after it', () => {
    const q = { ...base, dayOfMonth: 1, intervalMonths: 3, startDate: '2027-01-01' };
    expect(dueDates(q, '2026-12-07', '2027-12-31')).toEqual(['2027-01-01', '2027-04-01', '2027-07-01', '2027-10-01']);
    expect(dueDates(q, '2027-01-01', '2027-05-01')).toEqual(['2027-04-01']);
  });
  it('skips dates before the rule start date', () => {
    expect(dueDates({ ...base, startDate: '2027-02-10' }, '2027-01-15', '2027-03-31')).toEqual(['2027-02-28', '2027-03-31']);
  });
});

describe('ruleToTxn', () => {
  it('copies the rule fields and links back to the rule', () => {
    const t = ruleToTxn(base, '2027-01-31');
    expect(t).toMatchObject({ kind: 'expense', date: '2027-01-31', amountCents: 120000, categoryId: 1, costType: 'fixed', recurringRuleId: 1, note: 'Rent' });
  });
});

describe('generateDue', () => {
  it('is idempotent and never resurrects deleted entries', () => {
    const db = createDb(':memory:');
    db.update(settings).set({ startDate: '2026-10-01' }).where(eq(settings.id, 1)).run();
    createRule(db, { ...base, dayOfMonth: 1, startDate: '2026-10-01' });
    expect(generateDue(db, '2026-12-06')).toBe(3);
    expect(listTxns(db).map((t) => t.date)).toEqual(['2026-12-01', '2026-11-01', '2026-10-01']);
    expect(generateDue(db, '2026-12-06')).toBe(0);
    const dec = listTxns(db).find((t) => t.date === '2026-12-01')!;
    deleteTxn(db, dec.id);
    expect(generateDue(db, '2026-12-06')).toBe(0);
    expect(listTxns(db)).toHaveLength(2);
  });
});

import { nextDueDate, monthlyEquivalentCents, setAsideStatus } from '@/lib/domain/recurring';

describe('quarterly helpers', () => {
  const q = { ...base, amountCents: 97500, dayOfMonth: 1, intervalMonths: 3, startDate: '2027-01-01' };
  it('finds the next due date on or after today', () => {
    expect(nextDueDate(q, '2026-12-07')).toBe('2027-01-01');
    expect(nextDueDate(q, '2027-01-01')).toBe('2027-01-01');
    expect(nextDueDate(q, '2027-01-02')).toBe('2027-04-01');
  });
  it('spreads the amount evenly per month', () => {
    expect(monthlyEquivalentCents(q)).toBe(32500);
    expect(monthlyEquivalentCents({ ...q, intervalMonths: 1 })).toBe(97500);
  });
  it('says how much should be set aside by the end of this month', () => {
    // Next payment 2027-01-01; saving months are Oct, Nov, Dec → by end of December the full 975.
    expect(setAsideStatus(q, '2026-12-07')).toEqual({ dueDate: '2027-01-01', targetCents: 97500, perMonthCents: 32500, byEndOfThisMonthCents: 97500 });
    // Mid-cycle: after the January payment, Feb is the 1st saving month for April.
    expect(setAsideStatus(q, '2027-02-10')).toEqual({ dueDate: '2027-04-01', targetCents: 97500, perMonthCents: 32500, byEndOfThisMonthCents: 65000 });
  });
});
