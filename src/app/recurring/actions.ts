'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/lib/db/client';
import { parseRuleForm, type FieldErrors } from '@/lib/forms';
import { createRule, deleteRule, generateDue, getRule, updateRule } from '@/lib/repo/recurring';
import { todayLocal } from '@/lib/dates';

export type RuleFormState = { errors: FieldErrors; savedAt?: number };

export async function saveRuleAction(_prev: RuleFormState, fd: FormData): Promise<RuleFormState> {
  const { rule, errors } = parseRuleForm(fd);
  if (!rule) return { errors };
  const db = getDb();
  const id = Number(fd.get('id'));
  if (id) {
    const existing = getRule(db, id);
    if (!existing) return { errors: { form: 'That rule no longer exists.' } };
    updateRule(db, id, { ...rule, active: existing.active });
  } else {
    createRule(db, { ...rule, lastGeneratedDate: null });
  }
  generateDue(db, todayLocal());
  revalidatePath('/', 'layout');
  if (id) redirect('/recurring');
  return { errors: {}, savedAt: Date.now() };
}

export async function toggleRuleAction(fd: FormData): Promise<void> {
  const db = getDb();
  const rule = getRule(db, Number(fd.get('id')));
  if (!rule) return;
  // Re-activating starts from today, so paused months aren't back-filled.
  updateRule(db, rule.id, rule.active ? { active: false } : { active: true, lastGeneratedDate: todayLocal() });
  revalidatePath('/', 'layout');
}

export async function deleteRuleAction(fd: FormData): Promise<void> {
  deleteRule(getDb(), Number(fd.get('id')));
  revalidatePath('/', 'layout');
}
