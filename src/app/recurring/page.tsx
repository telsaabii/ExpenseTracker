import { Suspense } from 'react';
import Link from 'next/link';
import { loadDb } from '@/lib/server';
import { getRule, listRules } from '@/lib/repo/recurring';
import { listCategories } from '@/lib/repo/categories';
import { deriveExpense } from '@/lib/domain/shared';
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
  const income = active.filter((r) => r.kind === 'income').reduce((s, r) => s + r.amountCents, 0);
  const myFixed = active.filter((r) => r.kind === 'expense').reduce((s, r) => s + (r.myShareCents ?? r.amountCents), 0);

  return (
    <>
      <PageTitle>Recurring</PageTitle>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Monthly income" cents={income} />
        <Stat label="My monthly bills" cents={myFixed} hint="Your share of active bills" />
        <Stat label="Left after bills" cents={income - myFixed} tone="auto" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card title={editing ? 'Edit rule' : 'Add a recurring bill or income'}>
          <RuleForm key={editing?.id ?? 'new'} categories={cats} today={today} initial={editing} />
          <p className="mt-3 text-xs text-stone-500">Entries are added automatically on their day each month. You can still edit a month&apos;s entry if the amount differs (e.g. electricity). Days past the month&apos;s end land on its last day.</p>
        </Card>
        <div className="space-y-6">
          <RuleList title="Income" rules={rules.filter((r) => r.kind === 'income')} cats={cats} />
          <RuleList title="Bills & expenses" rules={rules.filter((r) => r.kind === 'expense')} cats={cats} />
        </div>
      </div>
    </>
  );
}

const PAID = { me: 'I pay', brother: 'Brother pays', split: 'Split' } as const;

function RuleList({ title, rules, cats }: { title: string; rules: RecurringRule[]; cats: Category[] }) {
  return (
    <Card title={title}>
      {rules.length === 0 ? <p className="text-sm text-stone-500">None yet.</p> : (
        <ul className="divide-y divide-stone-100">
          {rules.map((r) => {
            const shared = r.kind === 'expense' && (r.paidBy !== 'me' || r.myShareCents !== r.amountCents);
            const cashOut = r.kind === 'expense' ? deriveExpense({ amountCents: r.amountCents, paidBy: r.paidBy ?? 'me', myShareCents: r.myShareCents ?? r.amountCents }).cashOutCents : 0;
            return (
              <li key={r.id} className={`flex flex-wrap items-center gap-3 py-3 ${r.active ? '' : 'opacity-50'}`}>
                <div className="min-w-40 flex-1">
                  <div className="font-medium">{r.name}{!r.active && <span className="ml-2 text-xs text-stone-500">(paused)</span>}</div>
                  <div className="text-xs text-stone-500">
                    Every {ordinal(r.dayOfMonth)} · {r.account}
                    {r.kind === 'expense' && <> · {cats.find((c) => c.id === r.categoryId)?.name} · {r.costType}</>}
                    {shared && <> · {PAID[r.paidBy ?? 'me']}, my share <Money cents={r.myShareCents ?? 0} />, I pay <Money cents={cashOut} /></>}
                  </div>
                </div>
                <div className="text-right font-medium"><Money cents={r.amountCents} /></div>
                <div className="flex items-center gap-3 text-sm">
                  <Link href={`/recurring?edit=${r.id}`} className="text-stone-600 hover:underline">Edit</Link>
                  <form action={toggleRuleAction}><input type="hidden" name="id" value={r.id} /><button className="text-stone-600 hover:underline">{r.active ? 'Pause' : 'Resume'}</button></form>
                  <form action={deleteRuleAction}><input type="hidden" name="id" value={r.id} /><button className="btn-danger">Delete</button></form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
