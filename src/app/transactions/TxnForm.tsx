'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { saveTxnAction, type TxnFormState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';
import type { Category, Txn, TxnKind } from '@/lib/domain/types';
import { centsToInput } from '@/lib/money';

const KINDS: [TxnKind, string][] = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']];

export function TxnForm({ categories, sources, today, initial }: {
  categories: Category[]; sources: string[]; today: string; initial?: Txn;
}) {
  const [state, action, pending] = useActionState<TxnFormState, FormData>(saveTxnAction, { errors: {} });
  // Remount the inner form after each successful create so fields reset to defaults.
  return <Inner key={state.savedAt ?? 0} {...{ categories, sources, today, initial, state, action, pending }} />;
}

function Inner({ categories, sources, today, initial, state, action, pending }: {
  categories: Category[]; sources: string[]; today: string; initial?: Txn;
  state: TxnFormState; action: (fd: FormData) => void; pending: boolean;
}) {
  const e = state.errors;
  const onSubmit = useSubmit(action);
  const [kind, setKind] = useState<TxnKind>(initial?.kind ?? 'expense');
  const [categoryId, setCategoryId] = useState(String(initial?.categoryId ?? ''));
  const [costType, setCostType] = useState(initial?.costType ?? 'variable');
  const [account, setAccount] = useState(initial?.account ?? 'bank');

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-wrap gap-1 rounded-lg bg-stone-100 p-1">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setKind(k)}
            className={`flex-1 rounded-md px-2 py-1.5 text-sm ${kind === k ? 'bg-white font-medium shadow-sm' : 'text-stone-600'}`}>{label}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">Amount</label>
          <input id="amount" name="amount" className="input" inputMode="decimal" placeholder="0.00" autoFocus
            defaultValue={initial ? centsToInput(initial.amountCents) : ''} />
          <FieldError msg={e.amount} />
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" className="input" defaultValue={initial?.date ?? today} />
          <FieldError msg={e.date} />
        </div>
      </div>

      {kind === 'expense' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="categoryId">Category</label>
            <select id="categoryId" name="categoryId" className="input" value={categoryId}
              onChange={(ev) => {
                setCategoryId(ev.target.value);
                const c = categories.find((x) => String(x.id) === ev.target.value);
                if (c) setCostType(c.defaultCostType);
              }}>
              <option value="">Choose…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <FieldError msg={e.categoryId} />
          </div>
          <div>
            <label className="label" htmlFor="costType">Type</label>
            <select id="costType" name="costType" className="input" value={costType} onChange={(ev) => setCostType(ev.target.value as 'fixed' | 'variable')}>
              <option value="fixed">Fixed</option>
              <option value="variable">Variable</option>
            </select>
          </div>
        </div>
      )}

      {kind === 'income' && (
        <div>
          <label className="label" htmlFor="source">Source</label>
          <input id="source" name="source" className="input" list="sources" placeholder="Salary" defaultValue={initial?.source ?? ''} />
          <datalist id="sources">{sources.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="account">{kind === 'transfer' ? 'From' : kind === 'income' ? 'Into' : 'Paid from'}</label>
          <select id="account" name="account" className="input" value={account} onChange={(ev) => setAccount(ev.target.value as 'bank' | 'cash')}>
            <option value="bank">Bank</option>
            <option value="cash">Cash</option>
          </select>
        </div>
        {kind === 'transfer' ? (
          <div key="to">
            <label className="label">To</label>
            <input type="hidden" name="toAccount" value={account === 'bank' ? 'cash' : 'bank'} />
            <div className="input bg-stone-50">{account === 'bank' ? 'Cash' : 'Bank'}</div>
            <FieldError msg={e.toAccount} />
          </div>
        ) : (
          <div key="note">
            <label className="label" htmlFor="note">Note</label>
            <input id="note" name="note" className="input" defaultValue={initial?.note ?? ''} />
          </div>
        )}
      </div>

      <FieldError msg={e.form} />
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? 'Saving…' : initial ? 'Save changes' : 'Add'}</button>
        {initial && <Link href="/transactions" className="text-sm text-stone-500 hover:underline">Cancel</Link>}
        {state.savedAt && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}
