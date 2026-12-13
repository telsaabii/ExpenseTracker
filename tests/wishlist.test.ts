import { describe, it, expect } from 'vitest';
import { planCents, wishlistStats } from '@/lib/domain/wishlist';
import { createDb } from '@/lib/db/client';
import { createWish, listWishes, markBought } from '@/lib/repo/wishlist';
import { getTxn, listTxns } from '@/lib/repo/transactions';
import type { WishItem } from '@/lib/domain/types';

const item = (p: Partial<WishItem>): WishItem => ({ id: 1, name: 'Laptop', priceCents: 90000, priceMaxCents: null, priority: 2, targetDate: null, plannedMonth: null, url: null, note: null, boughtTxnId: null, ...p });
const ctx = { cashCents: 100000, bufferCents: 50000, savingsRateCents: 20000, today: '2026-12-06' };

describe('wishlistStats', () => {
  it('computes months to afford while keeping the buffer', () => {
    expect(wishlistStats(item({}), ctx)).toEqual({ afterBuyCents: 10000, affordableNow: false, monthsToAfford: 2, perMonthForTargetCents: null });
  });
  it('is affordable now when price fits above the buffer', () => {
    expect(wishlistStats(item({ priceCents: 40000 }), ctx)).toMatchObject({ affordableNow: true, monthsToAfford: 0 });
  });
  it('returns null months when not saving', () => {
    expect(wishlistStats(item({}), { ...ctx, savingsRateCents: 0 }).monthsToAfford).toBeNull();
    expect(wishlistStats(item({}), { ...ctx, savingsRateCents: -5000 }).monthsToAfford).toBeNull();
  });
  it('computes savings per month to hit a target date', () => {
    expect(wishlistStats(item({ targetDate: '2027-03-15' }), ctx).perMonthForTargetCents).toBe(13334);
    expect(wishlistStats(item({ targetDate: '2026-12-20' }), ctx).perMonthForTargetCents).toBe(40000);
  });
});

describe('markBought', () => {
  it('creates a personal expense and links it', () => {
    const db = createDb(':memory:');
    const id = createWish(db, { name: 'Headphones', priceCents: 25000, priceMaxCents: null, priority: 1, targetDate: null, plannedMonth: null, url: null, note: null });
    const txnId = markBought(db, id, { date: '2026-12-06', account: 'cash', categoryId: 15 });
    const t = getTxn(db, txnId)!;
    expect(t).toMatchObject({ kind: 'expense', amountCents: 25000, account: 'cash', categoryId: 15, note: 'Headphones' });
    expect(listWishes(db).find((w) => w.id === id)?.boughtTxnId).toBe(txnId);
  });
  it('marking the same item bought twice records one purchase', () => {
    const db = createDb(':memory:');
    const id = createWish(db, { name: 'Shoes', priceCents: 9000, priceMaxCents: null, priority: 2, targetDate: null, plannedMonth: null, url: null, note: null });
    const first = markBought(db, id, { date: '2026-12-06', account: 'bank', categoryId: 15 });
    const second = markBought(db, id, { date: '2026-12-06', account: 'bank', categoryId: 15 });
    expect(second).toBe(first);
    expect(listTxns(db).filter((t) => t.note === 'Shoes')).toHaveLength(1);
  });
});

import { paidCents } from '@/lib/domain/wishlist';
import { updateTxn } from '@/lib/repo/transactions';

describe('paidCents', () => {
  it('shows what was actually paid after the purchase entry is edited', () => {
    const db = createDb(':memory:');
    const id = createWish(db, { name: 'Jacket', priceCents: 12000, priceMaxCents: null, priority: 2, targetDate: null, plannedMonth: null, url: null, note: null });
    const txnId = markBought(db, id, { date: '2026-12-07', account: 'bank', categoryId: 15 });
    const t = getTxn(db, txnId)!;
    const { id: _id, ...rest } = t;
    updateTxn(db, txnId, { ...rest, amountCents: 9500 });
    const w = listWishes(db).find((x) => x.id === id)!;
    expect(paidCents(w, listTxns(db))).toBe(9500);
  });
  it('falls back to the wishlist price when no purchase entry exists', () => {
    expect(paidCents(item({ priceCents: 4000, boughtTxnId: 999 }), [])).toBe(4000);
  });
});

describe('price range', () => {
  const wish = { name: 'Phone', priceCents: 80000, priceMaxCents: 120000 as number | null, priority: 2 as const, targetDate: null, plannedMonth: null, url: null, note: null };
  it('plans on the top of the range, or the price when there is no range', () => {
    expect(planCents(item({ priceCents: 80000, priceMaxCents: 120000 }))).toBe(120000);
    expect(planCents(item({ priceCents: 80000 }))).toBe(80000);
  });
  it('works out affordability from the top of the range', () => {
    // 120000 − (100000 − 50000) = 70000 short → 4 months at 20000; 100000 − 120000 = −20000 after buying
    expect(wishlistStats(item({ priceCents: 80000, priceMaxCents: 120000 }), ctx))
      .toEqual({ afterBuyCents: -20000, affordableNow: false, monthsToAfford: 4, perMonthForTargetCents: null });
  });
  it('stores the range and records the top of it when bought without saying what was paid', () => {
    const db = createDb(':memory:');
    const id = createWish(db, wish);
    expect(listWishes(db).find((w) => w.id === id)).toMatchObject({ priceCents: 80000, priceMaxCents: 120000 });
    expect(getTxn(db, markBought(db, id, { date: '2026-12-13', account: 'bank', categoryId: 15 }))!.amountCents).toBe(120000);
  });
  it('records what was actually paid when given', () => {
    const db = createDb(':memory:');
    const id = createWish(db, wish);
    expect(getTxn(db, markBought(db, id, { date: '2026-12-13', account: 'bank', categoryId: 15, amountCents: 95000 }))!.amountCents).toBe(95000);
  });
});
