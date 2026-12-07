import { Suspense } from 'react';
import Link from 'next/link';
import { loadDb } from '@/lib/server';
import { getRule, listRules } from '@/lib/repo/recurring';
import { listCategories } from '@/lib/repo/categories';
import { monthlyEquivalentCents, nextDueDate } from '@/lib/domain/recurring';
import { formatMoney } from '@/lib/money';
import type { Category, RecurringRule } from '@/lib/domain/types';
import { Card, Loading, Money, PageTitle, Stat } from '@/components/ui';
import { RuleForm } from './RuleForm';
import { deleteRuleAction, toggleRuleAction } from './actions';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function RecurringPage({ searchParams }: { searchParams: SP }) {
  return <Suspense fallback={<Loading />}><Recurring searchParams={searchParams} /></Suspense>;
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

async function Recurring({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { db, today } = await loadDb();
  const rules = listRules(db);
  const cats = listCategories(db);
  const editing = sp.edit ? getRule(db, Number(sp.edit)) : undefined;
  const active = rules.filter((r) => r.active);
  const income = active.filter((r) => r.kind === 'income').reduce((s, r) => s + monthlyEquivalentCents(r), 0);
  const bills = active.filter((r) => r.kind === 'expense').reduce((s, r) => s + monthlyEquivalentCents(r), 0);

  return (
    <>
      <PageTitle>Recurring</PageTitle>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Monthly income" cents={income} />
        <Stat label="Monthly bills" cents={bills} hint="Bills paid every few months are spread per month" />
        <Stat label="Left after bills" cents={income - bills} tone="auto" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card title={editing ? 'Edit rule' : 'Add a recurring bill or income'}>
          <RuleForm key={editing?.id ?? 'new'} categories={cats} today={today} initial={editing} />
          <p className="mt-3 text-xs text-stone-500">Entries are added automatically on their day each month. You can still edit a month&apos;s entry if the amount differs (e.g. electricity). Days past the month&apos;s end land on its last day.</p>
        </Card>
        <div className="space-y-6">
          <RuleList title="Income" rules={rules.filter((r) => r.kind === 'income')} cats={cats} today={today} />
          <RuleList title="Bills & expenses" rules={rules.filter((r) => r.kind === 'expense')} cats={cats} today={today} />
        </div>
      </div>
    </>
  );
}

const every = (n: number) => (n === 1 ? 'Every month' : n === 12 ? 'Every year' : `Every ${n} months`);

function RuleList({ title, rules, cats, today }: { title: string; rules: RecurringRule[]; cats: Category[]; today: string }) {
  return (
    <Card title={title}>
      {rules.length === 0 ? <p className="text-sm text-stone-500">None yet.</p> : (
        <ul className="divide-y divide-stone-100">
          {rules.map((r) => (
            <li key={r.id} className={`flex flex-wrap items-center gap-3 py-3 ${r.active ? '' : 'opacity-50'}`}>
              <div className="min-w-40 flex-1">
                <div className="font-medium">{r.name}{!r.active && <span className="ml-2 text-xs text-stone-500">(paused)</span>}</div>
                <div className="text-xs text-stone-500">
                  {every(r.intervalMonths)} on the {ordinal(r.dayOfMonth)} · {r.account}
                  {r.kind === 'expense' && <> · {cats.find((c) => c.id === r.categoryId)?.name} · {r.costType}</>}
                  {r.active && <> · next {nextDueDate(r, today)}</>}
                </div>
              </div>
              <div className="text-right">
                <div className="font-medium"><Money cents={r.amountCents} /></div>
                {r.intervalMonths > 1 && <div className="text-xs text-stone-500">{formatMoney(monthlyEquivalentCents(r))}/month</div>}
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Link href={`/recurring?edit=${r.id}`} className="text-stone-600 hover:underline">Edit</Link>
                <form action={toggleRuleAction}><input type="hidden" name="id" value={r.id} /><button className="text-stone-600 hover:underline">{r.active ? 'Pause' : 'Resume'}</button></form>
                <form action={deleteRuleAction}><input type="hidden" name="id" value={r.id} /><button className="btn-danger">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
