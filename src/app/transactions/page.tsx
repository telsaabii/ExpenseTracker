import { Suspense } from 'react';
import { loadDb } from '@/lib/server';
import { listCategories } from '@/lib/repo/categories';
import { getSettings } from '@/lib/repo/settings';
import { getTxn, listIncomeSources, listTxns } from '@/lib/repo/transactions';
import { monthSummary } from '@/lib/domain/months';
import { monthBalances, type Balances } from '@/lib/domain/balance';
import { monthOf } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Card, Loading, PageTitle, Stat } from '@/components/ui';
import { MonthPicker } from '@/components/MonthPicker';
import { TxnForm } from './TxnForm';
import { TxnTable } from './TxnTable';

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
          <TxnTable txns={txns} categories={cats} startDate={settings.startDate} />
        </Card>
      </div>
    </>
  );
}
