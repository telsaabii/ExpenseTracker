import { Suspense } from 'react';
import Link from 'next/link';
import { loadDb } from '@/lib/server';
import { snapshot } from '@/lib/snapshot';
import { listCategories } from '@/lib/repo/categories';
import { listRules } from '@/lib/repo/recurring';
import { listWishes } from '@/lib/repo/wishlist';
import { monthSummary } from '@/lib/domain/months';
import { project } from '@/lib/domain/projection';
import { addMonths, monthLabel, monthOf } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Card, Loading, Money, PageTitle, Stat } from '@/components/ui';
import { ProjectionChart } from '@/components/ProjectionChart';

export default function DashboardPage() {
  return <Suspense fallback={<Loading />}><Dashboard /></Suspense>;
}

async function Dashboard() {
  const { db, today } = await loadDb();
  const snap = snapshot(db, today);
  const { balances: b, settings } = snap;
  const cats = listCategories(db);
  const thisMonth = monthOf(today);
  const cur = monthSummary(snap.txns, thisMonth, cats);
  const prev = monthSummary(snap.txns, addMonths(thisMonth, -1), cats);
  const runway = snap.avgSpendingCents > 0 ? b.cashTotalCents / snap.avgSpendingCents : null;
  const planned = listWishes(db).filter((w) => !w.boughtTxnId && w.plannedMonth).map((w) => ({ priceCents: w.priceCents, plannedMonth: w.plannedMonth! }));
  const points = project({ today, months: 6, cashStartCents: b.cashTotalCents, tabCents: b.tabCents, rules: listRules(db), txns: snap.trendTxns, plannedWishes: planned });
  const isNew = snap.txns.length === 0 && settings.bankOpeningCents === 0 && settings.cashOpeningCents === 0;

  const tab = Math.abs(b.tabCents);
  const dir = b.tabCents > 0 ? 'brother_paid_me' : 'i_paid_brother';

  return (
    <>
      <PageTitle right={<Link href="/transactions" className="btn">+ Add entry</Link>}>Dashboard</PageTitle>

      {isNew && (
        <Card className="mb-6 border-emerald-200 bg-emerald-50">
          <p className="text-sm">👋 Start by entering what&apos;s in your bank and wallet today in <Link href="/settings" className="font-medium underline">Settings</Link>, then add rent, bills and salary under <Link href="/recurring" className="font-medium underline">Recurring</Link>.</p>
        </Card>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bank" cents={b.bankCents} />
        <Stat label="Cash" cents={b.cashCents} />
        <Stat label="Total cash" cents={b.cashTotalCents} tone="auto" hint={runway != null ? `≈ ${runway.toFixed(1)} months of spending` : undefined} />
        <Stat label="Net position" cents={b.netCents} hint="Cash + brother tab" />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card title="Brother tab">
          {b.tabCents === 0 ? <p className="text-lg font-medium text-stone-600">All square 🤝</p> : (
            <>
              <p className="text-lg font-semibold">{b.tabCents > 0 ? `Brother owes you ${formatMoney(tab)}` : `You owe your brother ${formatMoney(tab)}`}</p>
              <Link href={`/transactions?kind=settlement&amount=${tab}&dir=${dir}`} className="btn-ghost mt-3">Settle up</Link>
            </>
          )}
        </Card>
        <Card title={monthLabel(thisMonth)} className="lg:col-span-2">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr><th /><th className="text-right">This month</th><th className="text-right">Last month</th></tr>
            </thead>
            <tbody>
              {([['Income', 'incomeCents'], ['My spending', 'spendingCents'], ['Fixed', 'fixedCents'], ['Variable', 'variableCents'], ['Net', 'netCents']] as const).map(([label, k]) => (
                <tr key={k} className="border-t border-stone-100">
                  <td className="py-1.5">{label}</td>
                  <td className="text-right"><Money cents={cur[k]} signed={k === 'netCents'} /></td>
                  <td className="text-right text-stone-500"><Money cents={prev[k]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {cur.byCategory.some((c) => c.over) && (
            <p className="mt-3 text-sm text-red-600">Over budget: {cur.byCategory.filter((c) => c.over).map((c) => c.name).join(', ')}</p>
          )}
        </Card>
      </div>

      <Card title={<span className="flex justify-between"><span>Next 6 months</span><Link href="/projection" className="font-normal text-emerald-700 hover:underline">Explore →</Link></span>}>
        <ProjectionChart points={points} showWishlist={planned.length > 0} showTab={b.tabCents !== 0} height={240} />
      </Card>
    </>
  );
}
