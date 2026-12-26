import { describe, it, expect } from 'vitest';
import { createDb } from '@/lib/db/client';
import { snapshot } from '@/lib/snapshot';
import { createTxn } from '@/lib/repo/transactions';
import { createWish, markBought } from '@/lib/repo/wishlist';
import { updateSettings } from '@/lib/repo/settings';

describe('snapshot', () => {
  it('leaves one-off wishlist purchases out of averages but still deducts them from cash', () => {
    const db = createDb(':memory:');
    updateSettings(db, { startDate: '2026-10-31', bankOpeningCents: 500000 });
    createTxn(db, { kind: 'income', date: '2026-11-01', amountCents: 300000, account: 'bank', toAccount: null, categoryId: null, costType: null, source: 'Salary', recurringRuleId: null, note: null });
    const id = createWish(db, { name: 'Laptop', priceCents: 150000, priceMaxCents: null, priority: 1, targetDate: null, plannedMonth: null, url: null, note: null });
    markBought(db, id, { date: '2026-11-10', account: 'bank', categoryId: 15 });
    const s = snapshot(db, '2026-12-06');
    expect(s.balances.cashTotalCents).toBe(650000);
    expect(s.savingsRateCents).toBe(300000);
    expect(s.avgSpendingCents).toBe(0);
    expect(s.trendTxns.some((t) => t.note === 'Laptop')).toBe(false);
  });

  it('counts entries dated today but not later ones in the balances', () => {
    const db = createDb(':memory:');
    updateSettings(db, { startDate: '2026-12-01', bankOpeningCents: 100000, cashOpeningCents: 10000 });
    const withdraw = (date: string, amountCents: number) =>
      createTxn(db, { kind: 'transfer', date, amountCents, account: 'bank', toAccount: 'cash', categoryId: null, costType: null, source: null, recurringRuleId: null, note: null });
    withdraw('2026-12-26', 5000);
    withdraw('2026-12-27', 20000);
    expect(snapshot(db, '2026-12-26').balances).toEqual({ bankCents: 95000, cashCents: 15000, cashTotalCents: 110000 });
    expect(snapshot(db, '2026-12-27').balances).toEqual({ bankCents: 75000, cashCents: 35000, cashTotalCents: 110000 });
  });

  it('lists only future-dated wishlist purchases as upcoming one-offs', () => {
    const db = createDb(':memory:');
    updateSettings(db, { startDate: '2026-12-01', bankOpeningCents: 500000 });
    const buy = (name: string, date: string) => {
      const id = createWish(db, { name, priceCents: 15000, priceMaxCents: null, priority: 1, targetDate: null, plannedMonth: null, url: null, note: null });
      markBought(db, id, { date, account: 'bank', categoryId: 15 });
    };
    buy('Desk', '2026-12-26');
    buy('Chair', '2027-01-10');
    const s = snapshot(db, '2026-12-26');
    expect(s.balances.cashTotalCents).toBe(485000);
    expect(s.upcomingOneOffs.map((t) => t.date)).toEqual(['2027-01-10']);
  });
});
