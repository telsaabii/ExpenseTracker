'use server';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db/client';
import { updateSettings } from '@/lib/repo/settings';
import { upsertCategory } from '@/lib/repo/categories';
import { parseMoney } from '@/lib/money';
import type { FieldErrors } from '@/lib/forms';
import type { CostType } from '@/lib/domain/types';

export type SettingsState = { errors: FieldErrors; savedAt?: number };

/** Signed money field (the opening tab may be negative: "I owe my brother"). */
function signedMoney(raw: string, key: string, errors: FieldErrors): number {
  const s = raw.trim();
  const neg = s.startsWith('-');
  const cents = parseMoney(neg ? s.slice(1) : s || '0');
  if (cents == null) { errors[key] = 'Enter an amount like 1200.00'; return 0; }
  return neg ? -cents : cents;
}

export async function saveSettingsAction(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const errors: FieldErrors = {};
  const get = (k: string) => String(fd.get(k) ?? '');
  const startDate = get('startDate');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) errors.startDate = 'Pick a date';
  const bankOpeningCents = signedMoney(get('bankOpening'), 'bankOpening', errors);
  const cashOpeningCents = signedMoney(get('cashOpening'), 'cashOpening', errors);
  const tabOpeningCents = signedMoney(get('tabOpening'), 'tabOpening', errors);
  const emergencyBufferCents = signedMoney(get('emergencyBuffer'), 'emergencyBuffer', errors);
  if (emergencyBufferCents < 0) errors.emergencyBuffer = 'Buffer cannot be negative';
  const projectionMonths = Number(get('projectionMonths'));
  if (!Number.isInteger(projectionMonths) || projectionMonths < 1 || projectionMonths > 36) errors.projectionMonths = '1–36 months';
  const currency = get('currency').trim().toUpperCase() || 'USD';
  if (!/^[A-Z]{3}$/.test(currency)) errors.currency = 'Use a 3-letter code like USD';
  if (Object.keys(errors).length) return { errors };
  updateSettings(getDb(), { startDate, bankOpeningCents, cashOpeningCents, tabOpeningCents, emergencyBufferCents, projectionMonths, currency });
  revalidatePath('/', 'layout');
  return { errors: {}, savedAt: Date.now() };
}

export async function saveCategoryAction(fd: FormData): Promise<void> {
  const name = String(fd.get('name') ?? '').trim();
  if (!name) return;
  const id = Number(fd.get('id')) || undefined;
  const budgetRaw = String(fd.get('budget') ?? '').trim();
  const monthlyBudgetCents = budgetRaw ? parseMoney(budgetRaw) : null;
  const defaultCostType: CostType = fd.get('defaultCostType') === 'fixed' ? 'fixed' : 'variable';
  try {
    upsertCategory(getDb(), { id, name, defaultCostType, monthlyBudgetCents });
  } catch {
    // Duplicate name: ignore silently; the list will show the existing one.
  }
  revalidatePath('/', 'layout');
}
