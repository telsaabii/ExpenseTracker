import { describe, it, expect } from 'vitest';
import { project } from '@/lib/domain/projection';
import type { RecurringRule } from '@/lib/domain/types';
import { txn } from './helpers';

const rule = (p: Partial<RecurringRule>): RecurringRule => ({
  id: 1, kind: 'expense', name: 'x', amountCents: 0, account: 'bank', categoryId: null, costType: 'fixed',
  paidBy: 'me', myShareCents: null, source: null, dayOfMonth: 1, startDate: '2026-01-01', active: true, lastGeneratedDate: null, ...p,
});
const v = (date: string, cents: number) => txn({ kind: 'expense', date, amountCents: cents, costType: 'variable', paidBy: 'me', myShareCents: cents });

describe('project', () => {
  it('matches the hand-worked example', () => {
    const pts = project({
      today: '2026-12-06', cashStartCents: 200000, tabCents: 30000, months: 2,
      rules: [
        rule({ id: 1, kind: 'income', amountCents: 300000, dayOfMonth: 25, costType: null, paidBy: null, source: 'Salary' }),
        rule({ id: 2, amountCents: 120000, myShareCents: 60000, dayOfMonth: 1 }),
        rule({ id: 3, amountCents: 999999, active: false }),
      ],
      txns: [v('2026-09-10', 50000), v('2026-10-10', 50000), v('2026-11-10', 50000), v('2026-12-02', 20000)],
      plannedWishes: [{ priceCents: 80000, plannedMonth: '2027-01' }],
    });
    expect(pts).toHaveLength(3);
    expect(pts[0]).toMatchObject({ month: '2026-12', incomeCents: 300000, fixedCents: 0, variableCents: 30000, balanceCents: 470000, balanceWithWishlistCents: 470000 });
    expect(pts[1]).toMatchObject({ month: '2027-01', incomeCents: 300000, fixedCents: 120000, variableCents: 50000, wishlistCents: 80000, balanceCents: 600000, balanceWithWishlistCents: 520000 });
    expect(pts[2]).toMatchObject({ month: '2027-02', balanceCents: 730000, balanceWithWishlistCents: 650000, netIfSettledCents: 880000 });
    expect(pts[0].netIfSettledCents).toBe(500000);
  });

  it('uses cash out for rules the brother pays', () => {
    const pts = project({ today: '2026-12-06', cashStartCents: 0, tabCents: 0, months: 1,
      rules: [rule({ amountCents: 120000, myShareCents: 60000, paidBy: 'brother' })], txns: [], plannedWishes: [] });
    expect(pts[1].fixedCents).toBe(0);
    expect(pts[1].netIfSettledCents).toBe(-60000);
  });

  it('counts overdue wishes in month 0', () => {
    const pts = project({ today: '2026-12-06', cashStartCents: 100000, tabCents: 0, months: 1, rules: [], txns: [],
      plannedWishes: [{ priceCents: 1000, plannedMonth: '2026-10' }] });
    expect(pts[0].wishlistCents).toBe(1000);
    expect(pts[0].balanceWithWishlistCents).toBe(99000);
  });

  it('stays flat with no history or rules, and never NaN', () => {
    const pts = project({ today: '2026-12-06', cashStartCents: 12345, tabCents: 0, months: 3, rules: [], txns: [], plannedWishes: [] });
    expect(pts.map((p) => p.balanceCents)).toEqual([12345, 12345, 12345, 12345]);
    expect(pts.every((p) => Object.values(p).every((x) => typeof x === 'string' || Number.isFinite(x)))).toBe(true);
  });
});
