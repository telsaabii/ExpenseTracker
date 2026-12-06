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
    createTxn(db, { kind: 'income', date: '2026-11-01', amountCents: 300000, account: 'bank', toAccount: null, categoryId: null, costType: null, paidBy: null, myShareCents: null, source: 'Salary', settlementDir: null, recurringRuleId: null, note: null });
    const id = createWish(db, { name: 'Laptop', priceCents: 150000, priority: 1, targetDate: null, plannedMonth: null, url: null, note: null });
    markBought(db, id, { date: '2026-11-10', account: 'bank', categoryId: 15 });
    const s = snapshot(db, '2026-12-06');
    expect(s.balances.cashTotalCents).toBe(650000);
    expect(s.savingsRateCents).toBe(300000);
    expect(s.avgSpendingCents).toBe(0);
    expect(s.trendTxns.some((t) => t.note === 'Laptop')).toBe(false);
  });
});
