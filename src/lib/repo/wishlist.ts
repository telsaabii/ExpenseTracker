import { asc, eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { transactions, wishlist } from '@/lib/db/schema';
import type { Account, WishItem } from '@/lib/domain/types';
import { planCents } from '@/lib/domain/wishlist';

export type NewWish = Omit<WishItem, 'id' | 'boughtTxnId'>;

export function listWishes(db: AppDb): WishItem[] {
  return db.select().from(wishlist).orderBy(asc(wishlist.priority), asc(wishlist.priceCents)).all();
}

export function createWish(db: AppDb, w: NewWish): number {
  return db.insert(wishlist).values(w).returning({ id: wishlist.id }).get().id;
}

export function updateWish(db: AppDb, id: number, w: Partial<NewWish>): void {
  db.update(wishlist).set(w).where(eq(wishlist.id, id)).run();
}

export function deleteWish(db: AppDb, id: number): void {
  db.delete(wishlist).where(eq(wishlist.id, id)).run();
}

/**
 * Records the purchase as a personal expense and links it to the item. Returns the new transaction id.
 * The expense is `amountCents` when given (what was actually paid), else the item's price (the top of its range).
 */
export function markBought(db: AppDb, id: number, p: { date: string; account: Account; categoryId: number; amountCents?: number }): number {
  return db.transaction((tx) => {
    const w = tx.select().from(wishlist).where(eq(wishlist.id, id)).get();
    if (!w) throw new Error(`Wishlist item ${id} not found`);
    if (w.boughtTxnId) return w.boughtTxnId;
    const txnId = tx.insert(transactions).values({
      kind: 'expense', date: p.date, amountCents: p.amountCents ?? planCents(w), account: p.account, categoryId: p.categoryId,
      costType: 'variable', note: w.name,
    }).returning({ id: transactions.id }).get().id;
    tx.update(wishlist).set({ boughtTxnId: txnId, plannedMonth: null }).where(eq(wishlist.id, id)).run();
    return txnId;
  });
}
