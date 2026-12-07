import type { Txn, WishItem } from './types';
import { monthOf, monthsBetween } from '@/lib/dates';

export interface WishStats {
  afterBuyCents: number; affordableNow: boolean;
  /** 0 = now; null = never at the current savings rate. */
  monthsToAfford: number | null;
  perMonthForTargetCents: number | null;
}

export function wishlistStats(
  item: WishItem,
  ctx: { cashCents: number; bufferCents: number; savingsRateCents: number; today: string },
): WishStats {
  const shortfall = item.priceCents - (ctx.cashCents - ctx.bufferCents);
  const affordableNow = shortfall <= 0;
  const monthsToAfford = affordableNow ? 0 : ctx.savingsRateCents > 0 ? Math.ceil(shortfall / ctx.savingsRateCents) : null;
  const perMonthForTargetCents = item.targetDate
    ? Math.ceil(Math.max(0, shortfall) / Math.max(1, monthsBetween(monthOf(ctx.today), monthOf(item.targetDate))))
    : null;
  return { afterBuyCents: ctx.cashCents - item.priceCents, affordableNow, monthsToAfford, perMonthForTargetCents };
}

/** What was actually paid for a bought item: its purchase entry's amount (which may have been edited), else the wishlist price. */
export function paidCents(item: WishItem, txns: Txn[]): number {
  return txns.find((t) => t.id === item.boughtTxnId)?.amountCents ?? item.priceCents;
}
