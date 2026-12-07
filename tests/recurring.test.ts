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
  costType: 'fixed', paidBy: 'me', myShareCents: 60000, source: null, dayOfMonth: 31,
  startDate: '2027-01-01', active: true, lastGeneratedDate: null,
};

describe('dueDates', () => {
  it('lands day-31 rules on the last day of shorter months', () => {
    expect(dueDates(base, '2027-01-15', '2027-03-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('skips dates before the rule start date', () => {
    expect(dueDates({ ...base, startDate: '2027-02-10' }, '2027-01-15', '2027-03-31')).toEqual(['2027-02-28', '2027-03-31']);
  });
});

describe('ruleToTxn', () => {
  it('copies the rule fields and links back to the rule', () => {
    const t = ruleToTxn(base, '2027-01-31');
    expect(t).toMatchObject({ kind: 'expense', date: '2027-01-31', amountCents: 120000, paidBy: 'me', myShareCents: 60000, recurringRuleId: 1, note: 'Rent' });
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
