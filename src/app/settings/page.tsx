import { Suspense } from 'react';
import { loadDb } from '@/lib/server';
import { getSettings } from '@/lib/repo/settings';
import { listCategories } from '@/lib/repo/categories';
import { centsToInput } from '@/lib/money';
import type { Category } from '@/lib/domain/types';
import { Card, Loading, PageTitle } from '@/components/ui';
import { SettingsForm } from './SettingsForm';
import { saveCategoryAction } from './actions';

export default function SettingsPage() {
  return <Suspense fallback={<Loading />}><SettingsView /></Suspense>;
}

async function SettingsView() {
  const { db } = await loadDb();
  const s = getSettings(db);
  const cats = listCategories(db);
  return (
    <>
      <PageTitle right={<a href="/api/export" className="btn-ghost">Download CSV</a>}>Settings</PageTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Starting point & preferences"><SettingsForm s={s} /></Card>
        <Card title="Categories">
          <p className="mb-3 text-xs text-stone-500">The type pre-fills new expenses. Leave the budget empty for no monthly limit.</p>
          <div className="space-y-2">
            {cats.map((c) => <CategoryRow key={c.id} c={c} />)}
            <CategoryRow />
          </div>
        </Card>
      </div>
      <Card title="Backup" className="mt-6">
        <p className="text-sm text-stone-600">All your data lives in one file: <code className="rounded bg-stone-100 px-1">data/expenses.db</code> inside the project folder. Copy that file somewhere safe to back up; copy it back to restore.</p>
      </Card>
    </>
  );
}

function CategoryRow({ c }: { c?: Category }) {
  return (
    <form action={saveCategoryAction} className="grid grid-cols-[1fr_110px_110px_auto] items-center gap-2">
      {c && <input type="hidden" name="id" value={c.id} />}
      <input name="name" className="input py-1.5" defaultValue={c?.name ?? ''} placeholder="New category" aria-label="Category name" />
      <select name="defaultCostType" className="input py-1.5" defaultValue={c?.defaultCostType ?? 'variable'} aria-label="Default type">
        <option value="fixed">Fixed</option><option value="variable">Variable</option>
      </select>
      <input name="budget" className="input py-1.5" inputMode="decimal" placeholder="Budget" aria-label="Monthly budget"
        defaultValue={c?.monthlyBudgetCents != null ? centsToInput(c.monthlyBudgetCents) : ''} />
      <button className="btn-ghost">{c ? 'Save' : 'Add'}</button>
    </form>
  );
}
