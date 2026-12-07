'use client';
import { useActionState } from 'react';
import { saveSettingsAction, type SettingsState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';
import type { Settings } from '@/lib/domain/types';
import { centsToInput } from '@/lib/money';

export function SettingsForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettingsAction, { errors: {} });
  const e = state.errors;
  const onSubmit = useSubmit(action);
  const field = (name: string, label: string, value: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} className="input" defaultValue={value} {...extra} />
      <FieldError msg={e[name]} />
    </div>
  );
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {field('startDate', 'Start date', s.startDate, { type: 'date' })}
      <p className="-mt-2 text-xs text-stone-500">Balances below are what you had at the start of this day. Entries on or after it change your balance; earlier entries count as history (they still feed averages and monthly views).</p>
      <div className="grid grid-cols-2 gap-3">
        {field('bankOpening', 'Bank balance', centsToInput(s.bankOpeningCents), { inputMode: 'decimal' })}
        {field('cashOpening', 'Cash in wallet', centsToInput(s.cashOpeningCents), { inputMode: 'decimal' })}
      </div>
      {field('tabOpening', 'Brother owes me (negative if I owe him)', centsToInput(s.tabOpeningCents), { inputMode: 'decimal' })}
      <div className="grid grid-cols-3 gap-3">
        {field('emergencyBuffer', 'Emergency buffer', centsToInput(s.emergencyBufferCents), { inputMode: 'decimal' })}
        {field('projectionMonths', 'Projection months', String(s.projectionMonths), { type: 'number', min: 1, max: 36 })}
        {field('currency', 'Currency', s.currency, { maxLength: 3 })}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</button>
        {state.savedAt && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}
