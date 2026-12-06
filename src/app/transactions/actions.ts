'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/lib/db/client';
import { parseTxnForm, type FieldErrors } from '@/lib/forms';
import { createTxn, deleteTxn, getTxn, updateTxn } from '@/lib/repo/transactions';
import { monthOf } from '@/lib/dates';

export type TxnFormState = { errors: FieldErrors; savedAt?: number };

export async function saveTxnAction(_prev: TxnFormState, fd: FormData): Promise<TxnFormState> {
  const { txn, errors } = parseTxnForm(fd);
  if (!txn) return { errors };
  const db = getDb();
  const id = Number(fd.get('id'));
  if (id) {
    const existing = getTxn(db, id);
    if (!existing) return { errors: { form: 'That entry no longer exists.' } };
    updateTxn(db, id, { ...txn, recurringRuleId: existing.recurringRuleId });
  } else {
    createTxn(db, txn);
  }
  revalidatePath('/', 'layout');
  if (id) redirect(`/transactions?month=${monthOf(txn.date)}`);
  return { errors: {}, savedAt: Date.now() };
}

export async function deleteTxnAction(fd: FormData): Promise<void> {
  const id = Number(fd.get('id'));
  if (id) deleteTxn(getDb(), id);
  revalidatePath('/', 'layout');
}
