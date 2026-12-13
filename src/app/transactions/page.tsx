import { Suspense } from 'react';
import Link from 'next/link';
import { loadDb } from '@/lib/server';
import { listCategories } from '@/lib/repo/categories';
import { getSettings } from '@/lib/repo/settings';
import { getTxn, listIncomeSources, listTxns } from '@/lib/repo/transactions';
import { monthSummary } from '@/lib/domain/months';
import { monthBalances, type Balances } from '@/lib/domain/balance';
import { monthOf } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import type { Category, Txn } from '@/lib/domain/types';
import { Card, Loading, Money, PageTitle, Stat } from '@/components/ui';
import { MonthPicker } from '@/components/MonthPicker';
import { TxnForm } from './TxnForm';
import { deleteTxnAction } from './actions';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function TransactionsPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<Loading />}>
      <Transactions searchParams={searchParams} />
    </Suspense>
  );
}

async function Transactions({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { db, today } = await loadDb();
  const month = typeof sp.month === 'string' && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : monthOf(today);
  const editing = sp.edit ? getTxn(db, Number(sp.edit)) : undefined;

  const cats = listCategories(db);
  const settings = getSettings(db);
  const allTxns = listTxns(db);
  const txns = allTxns.filter((t) => monthOf(t.date) === month);
  const sum = monthSummary(txns, month, cats);
  const bal = monthBalances(settings, allTxns, month);
  const noBalance = bal.start == null ? 'Before your start date' : undefined;
  const split = (b: Balances | null) => (b ? `Bank ${formatMoney(b.bankCents)} · Cash ${formatMoney(b.cashCents)}` : noBalance);

  return (
    <>
      <PageTitle right={<MonthPicker month={month} basePath="/transactions" />}>Transactions</PageTitle>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Start balance" cents={bal.start?.cashTotalCents ?? null} hint={split(bal.start)} />
        <Stat label="Income" cents={sum.incomeCents} />
        <Stat label="Spending" cents={sum.spendingCents} hint={`Fixed ${formatMoney(sum.fixedCents)} · Variable ${formatMoney(sum.variableCents)}`} />
        <Stat label="Net" cents={sum.netCents} tone="auto" />
        <Stat label={month === monthOf(today) ? 'End balance (so far)' : 'End balance'} cents={bal.end?.cashTotalCents ?? null} tone={bal.end ? 'auto' : undefined} hint={split(bal.end)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-6">
          <Card title={editing ? 'Edit entry' : 'Add entry'}>
            <TxnForm key={editing?.id ?? 'new'} categories={cats} sources={listIncomeSources(db)} today={today} initial={editing} />
          </Card>
          {sum.byCategory.length > 0 && (
            <Card title="By category">
              <ul className="space-y-2">
                {sum.byCategory.map((c) => {
                  const pct = c.budgetCents ? Math.min(100, Math.round((c.spentCents / c.budgetCents) * 100)) : null;
                  return (
                    <li key={c.categoryId}>
                      <div className="flex justify-between text-sm">
                        <span>{c.name}</span>
                        <span className={c.over ? 'font-medium text-red-600' : ''}>
                          {formatMoney(c.spentCents)}{c.budgetCents != null && <span className="text-stone-400"> / {formatMoney(c.budgetCents)}</span>}
                        </span>
                      </div>
                      {pct != null && (
                        <div className="mt-1 h-1.5 rounded-full bg-stone-100">
                          <div className={`h-1.5 rounded-full ${c.over ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <Card title={txns.length > 0 ? `Entries (${txns.length})` : 'Entries'}>
          {txns.length === 0 ? (
            <p className="text-sm text-stone-500">Nothing logged this month yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr><th className="py-2">Date</th><th>What</th><th>Account</th><th className="text-right">Amount</th><th /></tr>
                </thead>
                <tbody>
                  {txns.map((t) => (
                    <Row key={t.id} t={t} cats={cats} historical={t.date < settings.startDate} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function Row({ t, cats, historical }: { t: Txn; cats: Category[]; historical: boolean }) {
  let what: React.ReactNode;
  let signed: number;
  if (t.kind === 'expense') {
    what = (
      <>
        <span className="font-medium">{cats.find((c) => c.id === t.categoryId)?.name ?? 'Expense'}</span>
        <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs text-stone-600">{t.costType}</span>
        {t.recurringRuleId && <span className="ml-1 text-xs text-stone-400" title="From a recurring rule">↻</span>}
      </>
    );
    signed = -t.amountCents;
  } else if (t.kind === 'income') {
    what = <span className="font-medium">{t.source ?? 'Income'}</span>;
    signed = t.amountCents;
  } else {
    what = <span className="text-stone-600">Transfer {t.account} → {t.toAccount}</span>;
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
