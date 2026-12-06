'use server';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { createWish, deleteWish, markBought, updateWish } from '@/lib/repo/wishlist';
import { moneyField, type FieldErrors } from '@/lib/forms';
import { todayLocal } from '@/lib/dates';

export type WishFormState = { errors: FieldErrors; savedAt?: number };

export async function addWishAction(_prev: WishFormState, fd: FormData): Promise<WishFormState> {
  const errors: FieldErrors = {};
  const name = String(fd.get('name') ?? '').trim();
  if (!name) errors.name = 'Give it a name';
  const priceCents = moneyField(fd, 'price', errors);
  const targetDate = String(fd.get('targetDate') ?? '') || null;
  const priority = ([1, 2, 3] as const).find((p) => p === Number(fd.get('priority'))) ?? 2;
  if (Object.keys(errors).length) return { errors };
  createWish(getDb(), {
    name, priceCents, priority, targetDate, plannedMonth: null,
    url: String(fd.get('url') ?? '').trim() || null, note: String(fd.get('note') ?? '').trim() || null,
  });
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
  markBought(getDb(), Number(fd.get('id')), { date: todayLocal(), account, categoryId: Number(fd.get('categoryId')) });
  revalidatePath('/', 'layout');
}

export async function deleteWishAction(fd: FormData): Promise<void> {
  deleteWish(getDb(), Number(fd.get('id')));
  revalidatePath('/', 'layout');
}
