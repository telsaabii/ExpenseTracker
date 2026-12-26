'use server';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { parseCheckForm, type FieldErrors } from '@/lib/forms';
import { generateDue } from '@/lib/repo/recurring';
import { saveBalanceCheck } from '@/lib/repo/reconcile';
import { getSettings } from '@/lib/repo/settings';
import { todayLocal } from '@/lib/dates';

export type CheckState = { errors: FieldErrors; savedAt?: number };

export async function checkBalanceAction(_prev: CheckState, fd: FormData): Promise<CheckState> {
  const { actual, errors } = parseCheckForm(fd);
  if (!actual) return { errors };
  const db = getDb();
  const today = todayLocal();
  // Entries before the start date never change balances, so a check couldn't fix anything yet.
  if (today < getSettings(db).startDate) return { errors: { form: 'Your start date in Settings is in the future.' } };
  generateDue(db, today);
  saveBalanceCheck(db, actual, fd.get('transfer') === '1', today);
  revalidatePath('/', 'layout');
  return { errors: {}, savedAt: Date.now() };
}
