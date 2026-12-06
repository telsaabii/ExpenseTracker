'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { saveRuleAction, type RuleFormState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';
import type { Category, RecurringRule } from '@/lib/domain/types';
import { centsToInput, parseMoney } from '@/lib/money';
import { defaultMyShare } from '@/lib/domain/shared';

export function RuleForm({ categories, today, initial }: { categories: Category[]; today: string; initial?: RecurringRule }) {
  const [state, action, pending] = useActionState<RuleFormState, FormData>(saveRuleAction, { errors: {} });
  return <Inner key={state.savedAt ?? 0} {...{ categories, today, initial, state, action, pending }} />;
}

function Inner({ categories, today, initial, state, action, pending }: {
  categories: Category[]; today: string; initial?: RecurringRule; state: RuleFormState; action: (fd: FormData) => void; pending: boolean;
}) {
  const e = state.errors;
  const onSubmit = useSubmit(action);
  const [kind, setKind] = useState<'expense' | 'income'>(initial?.kind ?? 'expense');
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amountCents) : '');
  const [categoryId, setCategoryId] = useState(String(initial?.categoryId ?? ''));
  const [costType, setCostType] = useState(initial?.costType ?? 'fixed');
  const [shared, setShared] = useState(initial ? initial.kind === 'expense' && (initial.paidBy !== 'me' || initial.myShareCents !== initial.amountCents) : false);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="kind" value={kind} />
      <div className="flex gap-1 rounded-lg bg-stone-100 p-1">
        {(['expense', 'income'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)}
            className={`flex-1 rounded-md px-2 py-1.5 text-sm capitalize ${kind === k ? 'bg-white font-medium shadow-sm' : 'text-stone-600'}`}>{k === 'expense' ? 'Bill / expense' : 'Income'}</button>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" className="input" placeholder={kind === 'expense' ? 'Rent' : 'Salary'} defaultValue={initial?.name ?? ''} />
        <FieldError msg={e.name} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">{kind === 'expense' ? 'Total amount' : 'Amount'}</label>
          <input id="amount" name="amount" className="input" inputMode="decimal" placeholder="0.00" value={amount} onChange={(ev) => setAmount(ev.target.value)} />
          <FieldError msg={e.amount} />
        </div>
        <div>
          <label className="label" htmlFor="dayOfMonth">Day of month</label>
          <input id="dayOfMonth" name="dayOfMonth" type="number" min={1} max={31} className="input" defaultValue={initial?.dayOfMonth ?? 1} />
          <FieldError msg={e.dayOfMonth} />
        </div>
      </div>
      {kind === 'expense' ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="categoryId">Category</label>
              <select id="categoryId" name="categoryId" className="input" value={categoryId}
                onChange={(ev) => { setCategoryId(ev.target.value); const c = categories.find((x) => String(x.id) === ev.target.value); if (c) setCostType(c.defaultCostType); }}>
                <option value="">Choose…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <FieldError msg={e.categoryId} />
            </div>
            <div>
              <label className="label" htmlFor="costType">Type</label>
              <select id="costType" name="costType" className="input" value={costType} onChange={(ev) => setCostType(ev.target.value as 'fixed' | 'variable')}>
                <option value="fixed">Fixed</option><option value="variable">Variable</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="shared" checked={shared} onChange={(ev) => setShared(ev.target.checked)} /> Shared with my brother
          </label>
          {shared && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-amber-50 p-3">
              <div>
                <label className="label" htmlFor="paidBy">Who usually pays?</label>
                <select id="paidBy" name="paidBy" className="input" defaultValue={initial?.paidBy ?? 'me'}>
                  <option value="me">I pay it all</option><option value="brother">Brother pays it all</option><option value="split">We each pay our share</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="myShare">My share</label>
                <input id="myShare" name="myShare" className="input" inputMode="decimal" placeholder={centsToInput(defaultMyShare(parseMoney(amount) ?? 0, true))}
                  defaultValue={initial?.myShareCents != null && shared ? centsToInput(initial.myShareCents) : ''} />
                <FieldError msg={e.myShare} />
              </div>
            </div>
          )}
        </>
      ) : (
        <div>
          <label className="label" htmlFor="source">Source</label>
          <input id="source" name="source" className="input" placeholder="Salary" defaultValue={initial?.source ?? ''} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="account">Account</label>
          <select id="account" name="account" className="input" defaultValue={initial?.account ?? 'bank'}>
            <option value="bank">Bank</option><option value="cash">Cash</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="startDate">Starts</label>
          <input id="startDate" name="startDate" type="date" className="input" defaultValue={initial?.startDate ?? today} />
          <FieldError msg={e.startDate} />
        </div>
      </div>
      <FieldError msg={e.form ?? e.kind} />
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? 'Saving…' : initial ? 'Save changes' : 'Add rule'}</button>
        {initial && <Link href="/recurring" className="text-sm text-stone-500 hover:underline">Cancel</Link>}
        {state.savedAt && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}
