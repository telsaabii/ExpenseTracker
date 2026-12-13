'use server';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { createWish, deleteWish, markBought, updateWish } from '@/lib/repo/wishlist';
import { parseWishForm, type FieldErrors } from '@/lib/forms';
import { parseMoney } from '@/lib/money';
import { todayLocal } from '@/lib/dates';

export type WishFormState = { errors: FieldErrors; savedAt?: number };

export async function addWishAction(_prev: WishFormState, fd: FormData): Promise<WishFormState> {
  const { wish, errors } = parseWishForm(fd);
  if (!wish) return { errors };
  createWish(getDb(), wish);
  revalidatePath('/', 'layout');
  return { errors: {}, savedAt: Date.now() };
}

export async function planWishAction(fd: FormData): Promise<void> {
  const month = String(fd.get('plannedMonth') ?? '');
  updateWish(getDb(), Number(fd.get('id')), { plannedMonth: /^\d{4}-\d{2}$/.test(month) ? month : null });
  revalidatePath('/', 'layout');
}

export async function buyWishAction(fd: FormData): Promise<void> {
  const account = fd.get('account') === 'cash' ? 'cash' : 'bank';
  // Items with a price range ask what was actually paid; without a usable amount, nothing is recorded.
  let amountCents: number | undefined;
  if (fd.has('paid')) {
    const paid = parseMoney(String(fd.get('paid')));
    if (!paid) return;
    amountCents = paid;
  }
  markBought(getDb(), Number(fd.get('id')), { date: todayLocal(), account, categoryId: Number(fd.get('categoryId')), amountCents });
  revalidatePath('/', 'layout');
}

export async function deleteWishAction(fd: FormData): Promise<void> {
  deleteWish(getDb(), Number(fd.get('id')));
  revalidatePath('/', 'layout');
}
