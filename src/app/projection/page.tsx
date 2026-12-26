import { Suspense } from 'react';
import { loadDb } from '@/lib/server';
import { snapshot } from '@/lib/snapshot';
import { listRules } from '@/lib/repo/recurring';
import { listWishes } from '@/lib/repo/wishlist';
import { planCents } from '@/lib/domain/wishlist';
import { project } from '@/lib/domain/projection';
import { addMonths, monthLabel, monthOf } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { Card, Loading, Money, PageTitle, Stat } from '@/components/ui';
import { ProjectionChart } from '@/components/ProjectionChart';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default function ProjectionPage({ searchParams }: { searchParams: SP }) {
  return <Suspense fallback={<Loading />}><Projection searchParams={searchParams} /></Suspense>;
}

async function Projection({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { db, today } = await loadDb();
  const snap = snapshot(db, today);
  const months = Math.min(36, Math.max(1, Number(sp.months) || snap.settings.projectionMonths));
  const wishes = listWishes(db).filter((w) => !w.boughtTxnId);
  const nextMonth = addMonths(monthOf(today), 1);
  // Until the form is submitted, include whatever is already planned.
  const included = new Set(sp.applied
    ? ([] as string[]).concat(sp.w ?? []).map(Number)
    : wishes.filter((w) => w.plannedMonth).map((w) => w.id));
  const planned = wishes.filter((w) => included.has(w.id)).map((w) => ({ priceCents: planCents(w), plannedMonth: w.plannedMonth ?? nextMonth }));

  const points = project({
    today, months, cashStartCents: snap.balances.cashTotalCents,
    rules: listRules(db), txns: snap.trendTxns, upcomingOneOffs: snap.upcomingOneOffs, plannedWishes: planned,
  });
  const end = points[points.length - 1];
  const hasWish = planned.length > 0;

  return (
    <>
      <PageTitle>Projection</PageTitle>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Cash today" cents={snap.balances.cashTotalCents} />
        <Stat label={`In ${months} month${months === 1 ? '' : 's'}`} cents={end.balanceCents} tone="auto"
          hint={<>Change: <Money cents={end.balanceCents - snap.balances.cashTotalCents} signed /></>} />
        <Stat label="With wishlist" cents={hasWish ? end.balanceWithWishlistCents : null} tone="auto"
          hint={hasWish ? `${planned.length} item${planned.length === 1 ? '' : 's'} included` : 'Tick items below to include them'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card title="What if…">
          <form className="space-y-4">
            <input type="hidden" name="applied" value="1" />
            <div>
              <label className="label" htmlFor="months">Months ahead</label>
              <input id="months" name="months" type="number" min={1} max={36} defaultValue={months} className="input" />
            </div>
            {wishes.length > 0 && (
              <fieldset>
                <legend className="label">Buy from wishlist</legend>
                <div className="space-y-1.5">
                  {wishes.map((w) => (
                    <label key={w.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="w" value={w.id} defaultChecked={included.has(w.id)} />
                      <span className="flex-1">{w.name}</span>
                      <span className="text-stone-500">{formatMoney(planCents(w))}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-stone-500">Items without a planned month are counted next month. Price ranges count at their top price.</p>
              </fieldset>
            )}
            <button className="btn w-full">Update</button>
          </form>
        </Card>
        <div className="space-y-6">
          <Card title="Balance over time">
            <ProjectionChart points={points} showWishlist={hasWish} />
            <p className="mt-2 text-xs text-stone-500">
              Starts from your cash (bank + cash). Fixed = your recurring bills on the months they&apos;re actually due (a bill paid every 3 months shows up every 3rd month); variable = your average hand-logged variable spending over the last 3 full months. Entries you&apos;ve dated in the future are included in their month.
            </p>
          </Card>
          <Card title="Month by month">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr><th className="py-2">Month</th><th className="text-right">Income</th><th className="text-right">Fixed</th><th className="text-right">Variable</th>{hasWish && <th className="text-right">Wishlist</th>}<th className="text-right">Balance</th>{hasWish && <th className="text-right">With wishlist</th>}</tr>
                </thead>
                <tbody>
                  {points.map((p, i) => (
                    <tr key={p.month} className="border-t border-stone-100">
                      <td className="py-2">{monthLabel(p.month)}{i === 0 && <span className="ml-1 text-xs text-stone-400">(rest of month)</span>}</td>
                      <td className="text-right"><Money cents={p.incomeCents} /></td>
                      <td className="text-right"><Money cents={p.fixedCents} /></td>
                      <td className="text-right"><Money cents={p.variableCents} /></td>
                      {hasWish && <td className="text-right"><Money cents={p.wishlistCents} /></td>}
                      <td className={`text-right font-medium ${p.balanceCents < 0 ? 'text-red-600' : ''}`}><Money cents={p.balanceCents} /></td>
                      {hasWish && <td className={`text-right ${p.balanceWithWishlistCents < 0 ? 'text-red-600' : ''}`}><Money cents={p.balanceWithWishlistCents} /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
