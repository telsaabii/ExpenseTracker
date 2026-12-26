import { Suspense } from 'react';
import Link from 'next/link';
import { loadDb } from '@/lib/server';
import { snapshot } from '@/lib/snapshot';
import { listCategories } from '@/lib/repo/categories';
import { listRules } from '@/lib/repo/recurring';
import { listWishes } from '@/lib/repo/wishlist';
import { monthSummary } from '@/lib/domain/months';
import { project } from '@/lib/domain/projection';
import { setAsideStatus } from '@/lib/domain/recurring';
import { planCents } from '@/lib/domain/wishlist';
import { addMonths, monthLabel, monthOf } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Card, Loading, Money, PageTitle, Stat } from '@/components/ui';
import { ProjectionChart } from '@/components/ProjectionChart';
import { BalanceCheck } from './BalanceCheck';

export default function DashboardPage() {
  return <Suspense fallback={<Loading />}><Dashboard /></Suspense>;
}

const shortDate = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

async function Dashboard() {
  const { db, today } = await loadDb();
  const snap = snapshot(db, today);
  const { balances: b, settings } = snap;
  const cats = listCategories(db);
  const rules = listRules(db);
  const thisMonth = monthOf(today);
  const cur = monthSummary(snap.txns, thisMonth, cats);
  const prev = monthSummary(snap.txns, addMonths(thisMonth, -1), cats);
  const runway = snap.avgSpendingCents > 0 ? b.cashTotalCents / snap.avgSpendingCents : null;
  const planned = listWishes(db).filter((w) => !w.boughtTxnId && w.plannedMonth).map((w) => ({ priceCents: planCents(w), plannedMonth: w.plannedMonth! }));
  const points = project({ today, months: 6, cashStartCents: b.cashTotalCents, rules, txns: snap.trendTxns, upcomingOneOffs: snap.upcomingOneOffs, plannedWishes: planned });
  const isNew = snap.txns.length === 0 && settings.bankOpeningCents === 0 && settings.cashOpeningCents === 0;
  const saving = rules.filter((r) => r.active && r.kind === 'expense' && r.intervalMonths > 1).map((r) => ({ r, s: setAsideStatus(r, today) }));

  return (
    <>
      <PageTitle right={<Link href="/transactions" className="btn">+ Add entry</Link>}>Dashboard</PageTitle>

      {isNew && (
        <Card className="mb-6 border-emerald-200 bg-emerald-50">
          <p className="text-sm">👋 Start by entering what&apos;s in your bank and wallet today in <Link href="/settings" className="font-medium underline">Settings</Link>, then add rent, bills and salary under <Link href="/recurring" className="font-medium underline">Recurring</Link>.</p>
        </Card>
      )}

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Bank" cents={b.bankCents} />
        <Stat label="Cash" cents={b.cashCents} />
        <Stat label="Total" cents={b.cashTotalCents} tone="auto" hint={runway != null ? `≈ ${runway.toFixed(1)} months of spending` : undefined} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card title="Set aside for upcoming bills">
          {saving.length === 0 ? (
            <p className="text-sm text-stone-500">Bills you pay every few months (set under <Link href="/recurring" className="underline">Recurring</Link>) show here with how much to put aside each month.</p>
          ) : (
            <ul className="space-y-3">
              {saving.map(({ r, s }) => (
                <li key={r.id}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{r.name}</span>
                    <span>{formatMoney(s.targetCents)} on {shortDate(s.dueDate)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-stone-100">
                    <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${Math.round((s.byEndOfThisMonthCents / s.targetCents) * 100)}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-stone-500">
                    Put aside {formatMoney(s.perMonthCents)}/month · have {formatMoney(s.byEndOfThisMonthCents)} ready by the end of {monthLabel(thisMonth)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={monthLabel(thisMonth)} className="lg:col-span-2">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr><th /><th className="text-right">This month</th><th className="text-right">Last month</th></tr>
            </thead>
            <tbody>
              {([['Income', 'incomeCents'], ['Spending', 'spendingCents'], ['Fixed', 'fixedCents'], ['Variable', 'variableCents'], ['Net', 'netCents']] as const).map(([label, k]) => (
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

      <Card title="Check my balance" className="mb-6"><BalanceCheck bankCents={b.bankCents} cashCents={b.cashCents} /></Card>

      <Card title={<span className="flex justify-between"><span>Next 6 months</span><Link href="/projection" className="font-normal text-emerald-700 hover:underline">Explore →</Link></span>}>
        <ProjectionChart points={points} showWishlist={planned.length > 0} height={240} />
      </Card>
    </>
  );
}
