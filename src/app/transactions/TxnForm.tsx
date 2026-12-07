'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { saveTxnAction, type TxnFormState } from './actions';
import { FieldError } from '@/components/ui';
import { useSubmit } from '@/components/useSubmit';
import type { Category, Txn, TxnKind } from '@/lib/domain/types';
import { centsToInput, parseMoney } from '@/lib/money';
import { defaultMyShare } from '@/lib/domain/shared';

export interface TxnPreset { kind?: TxnKind; amountCents?: number; settlementDir?: 'brother_paid_me' | 'i_paid_brother' }

const KINDS: [TxnKind, string][] = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['settlement', 'Brother payback']];

export function TxnForm({ categories, sources, today, initial, preset }: {
  categories: Category[]; sources: string[]; today: string; initial?: Txn; preset?: TxnPreset;
}) {
  const [state, action, pending] = useActionState<TxnFormState, FormData>(saveTxnAction, { errors: {} });
  // Remount the inner form after each successful create so fields reset to defaults.
  return <Inner key={state.savedAt ?? 0} {...{ categories, sources, today, initial, preset, state, action, pending }} />;
}

function Inner({ categories, sources, today, initial, preset, state, action, pending }: {
  categories: Category[]; sources: string[]; today: string; initial?: Txn; preset?: TxnPreset;
  state: TxnFormState; action: (fd: FormData) => void; pending: boolean;
}) {
  const e = state.errors;
  const onSubmit = useSubmit(action);
  const [kind, setKind] = useState<TxnKind>(initial?.kind ?? preset?.kind ?? 'expense');
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amountCents) : preset?.amountCents ? centsToInput(preset.amountCents) : '');
  const [categoryId, setCategoryId] = useState(String(initial?.categoryId ?? ''));
  const [costType, setCostType] = useState(initial?.costType ?? 'variable');
  const [shared, setShared] = useState(initial ? initial.kind === 'expense' && (initial.paidBy !== 'me' || initial.myShareCents !== initial.amountCents) : false);
  const [myShare, setMyShare] = useState(initial?.myShareCents != null && shared ? centsToInput(initial.myShareCents) : '');
  const [account, setAccount] = useState(initial?.account ?? 'bank');

  const amountCents = parseMoney(amount) ?? 0;
  const sharePlaceholder = centsToInput(defaultMyShare(amountCents, true));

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
          <label className="label" htmlFor="amount">{kind === 'expense' ? 'Total amount' : 'Amount'}</label>
          <input id="amount" name="amount" className="input" inputMode="decimal" placeholder="0.00" autoFocus
            value={amount} onChange={(ev) => setAmount(ev.target.value)} />
          <FieldError msg={e.amount} />
        </div>
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" className="input" defaultValue={initial?.date ?? today} />
          <FieldError msg={e.date} />
        </div>
      </div>

      {kind === 'expense' && (
        <>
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
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="shared" checked={shared} onChange={(ev) => setShared(ev.target.checked)} />
            Shared with my brother
          </label>
          {shared && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-amber-50 p-3">
              <div>
                <label className="label" htmlFor="paidBy">Who paid?</label>
                <select id="paidBy" name="paidBy" className="input" defaultValue={initial?.paidBy ?? 'me'}>
                  <option value="me">I paid it all</option>
                  <option value="brother">Brother paid it all</option>
                  <option value="split">We each paid our share</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="myShare">My share</label>
                <input id="myShare" name="myShare" className="input" inputMode="decimal" placeholder={sharePlaceholder}
                  value={myShare} onChange={(ev) => setMyShare(ev.target.value)} />
                <FieldError msg={e.myShare} />
              </div>
            </div>
          )}
        </>
      )}

      {kind === 'income' && (
        <div>
          <label className="label" htmlFor="source">Source</label>
          <input id="source" name="source" className="input" list="sources" placeholder="Salary" defaultValue={initial?.source ?? ''} />
          <datalist id="sources">{sources.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
      )}

      {kind === 'settlement' && (
        <div>
          <label className="label" htmlFor="settlementDir">Direction</label>
          <select id="settlementDir" name="settlementDir" className="input" defaultValue={initial?.settlementDir ?? preset?.settlementDir ?? 'brother_paid_me'}>
            <option value="brother_paid_me">Brother paid me back</option>
            <option value="i_paid_brother">I paid my brother back</option>
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="account">{kind === 'transfer' ? 'From' : kind === 'income' || (kind === 'settlement') ? 'Account' : 'Paid from'}</label>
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
