'use client';
import { useActionState, useState } from 'react';
import { checkBalanceAction, type CheckState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';
import { planCheck } from '@/lib/domain/reconcile';
import { parseCheckForm } from '@/lib/forms';
import { formatMoney } from '@/lib/money';

interface Props { bankCents: number; cashCents: number; }

export function BalanceCheck(props: Props) {
  const [state, action, pending] = useActionState<CheckState, FormData>(checkBalanceAction, { errors: {} });
  // Remount after each successful save so the fields clear.
  return <Inner key={state.savedAt ?? 0} {...props} {...{ state, action, pending }} />;
}

const NAMES = { bank: 'Bank', cash: 'Cash' } as const;

function Inner({ bankCents, cashCents, state, action, pending }: Props & {
  state: CheckState; action: (fd: FormData) => void; pending: boolean;
}) {
  const onSubmit = useSubmit(action);
  const [typed, setTyped] = useState({ bank: '', cash: '' });
  const [asTransfer, setAsTransfer] = useState(true);

  const app = { bankCents, cashCents };
  const fd = new FormData();
  fd.set('bank', typed.bank);
  fd.set('cash', typed.cash);
  const { actual, errors } = parseCheckForm(fd);
  const suggestion = actual && planCheck(app, actual, true).transfer;
  const plan = actual && planCheck(app, actual, asTransfer);
  const total = (kind: 'expense' | 'income') => {
    const parts = plan?.adjustments.filter((a) => a.kind === kind) ?? [];
    return { cents: parts.reduce((s, a) => s + a.amountCents, 0), split: parts.map((a) => `${NAMES[a.account]} ${formatMoney(a.amountCents)}`).join(' · ') };
  };
  const spent = total('expense');
  const extra = total('income');
  const nothingToSave = !plan || (!plan.transfer && plan.adjustments.length === 0);

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <p className="text-xs text-stone-500">Enter what you really have. Any gap is logged as untracked spending. Leave a field empty to skip that account.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['bank', 'cash'] as const).map((k) => (
          <div key={k}>
            <label className="label" htmlFor={`check-${k}`}>{NAMES[k]}: actually have</label>
            <input id={`check-${k}`} name={k} className="input" inputMode="text" autoComplete="off" placeholder="0.00"
              value={typed[k]} onChange={(ev) => setTyped({ ...typed, [k]: ev.target.value })} />
            <p className="mt-1 text-xs text-stone-500">App says {formatMoney(app[`${k}Cents`])}</p>
            <FieldError msg={errors[k] ?? state.errors[k]} />
          </div>
        ))}
      </div>

      {suggestion && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="transfer" value="1" className="mt-1" checked={asTransfer} onChange={(ev) => setAsTransfer(ev.target.checked)} />
          <span>Log {formatMoney(suggestion.amountCents)} as a {suggestion.from === 'bank' ? 'withdrawal (Bank → Cash)' : 'deposit (Cash → Bank)'} you forgot to add</span>
        </label>
      )}

      <div role="status" className="text-sm">
        {spent.cents > 0 && <p><span className="font-medium">Untracked spending: {formatMoney(spent.cents)}</span> <span className="text-stone-500">({spent.split})</span></p>}
        {extra.cents > 0 && (
          <p><span className="font-medium">More than expected: {formatMoney(extra.cents)}</span> <span className="text-stone-500">({extra.split}). Check for missed income or a wrong entry first; saving logs it as untracked income.</span></p>
        )}
        {actual && nothingToSave && <p className="text-emerald-700">Your balances match.</p>}
      </div>

      <FieldError msg={state.errors.form} />
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending || nothingToSave}>{pending ? 'Saving…' : 'Save'}</button>
        {state.savedAt && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}
