'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Money } from '@/components/ui';
import { sortTxns, txnLabel, type SortDir, type SortKey } from '@/lib/domain/sort';
import type { Category, Txn } from '@/lib/domain/types';
import { deleteTxnAction } from './actions';

/** `first` is the direction used when a column is first picked. */
const COLUMNS: { key: SortKey; label: string; first: SortDir; className?: string }[] = [
  { key: 'date', label: 'Date', first: 'desc', className: 'py-2' },
  { key: 'what', label: 'What', first: 'asc' },
  { key: 'account', label: 'Account', first: 'asc' },
  { key: 'amount', label: 'Amount', first: 'desc', className: 'text-right' },
];

export function TxnTable({ txns, categories, startDate }: { txns: Txn[]; categories: Category[]; startDate: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'date', dir: 'desc' });

  if (txns.length === 0) return <p className="text-sm text-stone-500">Nothing logged this month yet.</p>;

  const pick = (key: SortKey, first: SortDir) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: first }));

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-stone-500">
          <tr>
            {COLUMNS.map(({ key, label, first, className }) => {
              const active = sort.key === key;
              return (
                <th key={key} className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" onClick={() => pick(key, first)} title={`Sort by ${label.toLowerCase()}`}
                    className={`cursor-pointer whitespace-nowrap uppercase tracking-wide hover:text-stone-900 ${active ? 'text-stone-900' : ''}`}>
                    {label}
                    <span aria-hidden="true" className={`ml-1 ${active ? '' : 'text-stone-300'}`}>{active ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
                  </button>
                </th>
              );
            })}
            <th />
          </tr>
        </thead>
        <tbody>
          {sortTxns(txns, categories, sort.key, sort.dir).map((t) => (
            <Row key={t.id} t={t} cats={categories} historical={t.date < startDate} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ t, cats, historical }: { t: Txn; cats: Category[]; historical: boolean }) {
  let what: ReactNode;
  let signed: number;
  if (t.kind === 'expense') {
    what = (
      <>
        <span className="font-medium">{txnLabel(t, cats)}</span>
        <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-600">{t.costType}</span>
        {t.recurringRuleId && <span className="ml-1 text-xs text-stone-400" title="From a recurring rule">↻</span>}
      </>
    );
    signed = -t.amountCents;
  } else if (t.kind === 'income') {
    what = <span className="font-medium">{txnLabel(t, cats)}</span>;
    signed = t.amountCents;
  } else {
    what = <span className="text-stone-600">{txnLabel(t, cats)}</span>;
    signed = 0;
  }
  return (
    <tr className="border-t border-stone-100">
      <td className="py-2 whitespace-nowrap text-stone-500">{t.date.slice(5)}{historical && <span className="ml-1 text-xs" title="Before your start date: history only, doesn't change balances">🕘</span>}</td>
      <td>{what}{t.note && t.note !== (t.kind === 'income' ? t.source : '') && <div className="text-xs text-stone-500">{t.note}</div>}</td>
      <td className="capitalize text-stone-500">{t.account}</td>
      <td className="text-right">{signed === 0 ? <Money cents={t.amountCents} /> : <Money cents={signed} signed />}</td>
      <td className="whitespace-nowrap pl-3 text-right">
        <Link href={`/transactions?month=${t.date.slice(0, 7)}&edit=${t.id}`} className="mr-3 text-sm text-stone-600 hover:underline">Edit</Link>
        <form action={deleteTxnAction} className="inline">
          <input type="hidden" name="id" value={t.id} />
          <button className="btn-danger">Delete</button>
        </form>
      </td>
    </tr>
  );
}
