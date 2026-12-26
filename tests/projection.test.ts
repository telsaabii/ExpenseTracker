import { describe, it, expect } from 'vitest';
import { project, type ProjectionInput } from '@/lib/domain/projection';
import type { RecurringRule, Txn } from '@/lib/domain/types';
import { txn } from './helpers';

const rule = (p: Partial<RecurringRule>): RecurringRule => ({
  id: 1, kind: 'expense', name: 'x', amountCents: 0, account: 'bank', categoryId: null, costType: 'fixed',
  source: null, dayOfMonth: 1, intervalMonths: 1, startDate: '2026-01-01', active: true, lastGeneratedDate: null, ...p,
});
const v = (date: string, cents: number) => txn({ kind: 'expense', date, amountCents: cents, costType: 'variable' });

describe('project', () => {
  it('matches the hand-worked example', () => {
    const pts = project({
      today: '2026-12-06', cashStartCents: 200000, months: 2,
      rules: [
        rule({ id: 1, kind: 'income', amountCents: 300000, dayOfMonth: 25, costType: null, source: 'Salary' }),
        rule({ id: 2, amountCents: 60000, dayOfMonth: 1 }),
        rule({ id: 3, amountCents: 999999, active: false }),
      ],
      txns: [v('2026-09-10', 50000), v('2026-10-10', 50000), v('2026-11-10', 50000), v('2026-12-02', 20000)],
      plannedWishes: [{ priceCents: 80000, plannedMonth: '2027-01' }],
    });
    expect(pts).toHaveLength(3);
    expect(pts[0]).toMatchObject({ month: '2026-12', incomeCents: 300000, fixedCents: 0, variableCents: 30000, balanceCents: 470000, balanceWithWishlistCents: 470000 });
    expect(pts[1]).toMatchObject({ month: '2027-01', incomeCents: 300000, fixedCents: 60000, variableCents: 50000, wishlistCents: 80000, balanceCents: 660000, balanceWithWishlistCents: 580000 });
    expect(pts[2]).toMatchObject({ month: '2027-02', balanceCents: 850000, balanceWithWishlistCents: 770000 });
  });

  it('charges a 3-monthly bill only in its due months', () => {
    const pts = project({ today: '2026-12-07', cashStartCents: 0, months: 6,
      rules: [rule({ amountCents: 97500, dayOfMonth: 1, intervalMonths: 3, startDate: '2027-01-01' })], txns: [], plannedWishes: [] });
    expect(pts.map((p) => p.fixedCents)).toEqual([0, 97500, 0, 0, 97500, 0, 0]);
  });

  it('counts overdue wishes in month 0', () => {
    const pts = project({ today: '2026-12-06', cashStartCents: 100000, months: 1, rules: [], txns: [],
      plannedWishes: [{ priceCents: 1000, plannedMonth: '2026-10' }] });
    expect(pts[0].wishlistCents).toBe(1000);
    expect(pts[0].balanceWithWishlistCents).toBe(99000);
  });

  it('stays flat with no history or rules, and never NaN', () => {
    const pts = project({ today: '2026-12-06', cashStartCents: 12345, months: 3, rules: [], txns: [], plannedWishes: [] });
    expect(pts.map((p) => p.balanceCents)).toEqual([12345, 12345, 12345, 12345]);
    expect(pts.every((p) => Object.values(p).every((x) => typeof x === 'string' || Number.isFinite(x)))).toBe(true);
  });

  describe('entries dated after today', () => {
    const history = [v('2026-09-10', 50000), v('2026-10-10', 50000), v('2026-11-10', 50000)];
    const run = (txns: Txn[], extra: Partial<ProjectionInput> = {}) =>
      project({ today: '2026-12-06', cashStartCents: 200000, months: 2, rules: [], txns, plannedWishes: [], ...extra });

    it('adds future income and fixed expenses in the month they are dated', () => {
      const pts = run([
        txn({ kind: 'income', date: '2027-01-01', amountCents: 30000 }),
        txn({ kind: 'expense', date: '2027-01-15', amountCents: 10000, costType: 'fixed' }),
      ]);
      expect(pts.map((p) => p.incomeCents)).toEqual([0, 30000, 0]);
      expect(pts.map((p) => p.fixedCents)).toEqual([0, 10000, 0]);
      expect(pts.map((p) => p.balanceCents)).toEqual([200000, 220000, 220000]);
    });

    it('does not add entries dated today, which are already in the starting balance', () => {
      const pts = run([txn({ kind: 'income', date: '2026-12-06', amountCents: 30000 })]);
      expect(pts[0].balanceCents).toBe(200000);
    });

    it('ignores future transfers', () => {
      const pts = run([txn({ kind: 'transfer', date: '2027-01-01', amountCents: 20000, toAccount: 'cash' })]);
      expect(pts.map((p) => p.balanceCents)).toEqual([200000, 200000, 200000]);
    });

    it('counts a future variable expense as part of the usual monthly estimate', () => {
      const pts = run([...history, v('2027-01-10', 20000)]);
      expect(pts[1].variableCents).toBe(50000);
    });

    it('raises the estimate when future variable expenses exceed it', () => {
      const pts = run([...history, v('2027-01-10', 70000)]);
      expect(pts.map((p) => p.variableCents)).toEqual([50000, 70000, 50000]);
    });

    it('keeps later-this-month variable expenses in the rest-of-month estimate', () => {
      // 40000 already spent + 20000 still to come beats the 50000 average: 20000 is left to pay.
      const pts = run([...history, v('2026-12-02', 40000), v('2026-12-20', 20000)]);
      expect(pts[0].variableCents).toBe(20000);
      // 10000 spent + 20000 to come is under the average: 40000 is left to pay, including the 20000.
      expect(run([...history, v('2026-12-02', 10000), v('2026-12-20', 20000)])[0].variableCents).toBe(40000);
    });

    it('adds future one-off purchases on top of the usual estimate', () => {
      const pts = run(history, { upcomingOneOffs: [v('2027-01-10', 15000)] });
      expect(pts[1].variableCents).toBe(65000);
      expect(pts[1].balanceCents).toBe(200000 - 50000 - 65000);
    });
  });
});
