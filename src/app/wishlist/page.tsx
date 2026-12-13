import { Suspense } from 'react';
import { loadDb } from '@/lib/server';
import { snapshot } from '@/lib/snapshot';
import { listWishes } from '@/lib/repo/wishlist';
import { listCategories } from '@/lib/repo/categories';
import { paidCents, planCents, wishlistStats } from '@/lib/domain/wishlist';
import { addMonths, monthLabel, monthOf } from '@/lib/dates';
import { centsToInput, formatMoney } from '@/lib/money';
import type { Category, WishItem } from '@/lib/domain/types';
import { Card, Loading, PageTitle, Stat } from '@/components/ui';
import { WishForm } from './WishForm';
import { buyWishAction, deleteWishAction, planWishAction } from './actions';

export default function WishlistPage() {
  return <Suspense fallback={<Loading />}><Wishlist /></Suspense>;
}

const PRIORITY = { 1: ['High', 'bg-rose-100 text-rose-800'], 2: ['Medium', 'bg-amber-100 text-amber-800'], 3: ['Low', 'bg-stone-100 text-stone-600'] } as const;

async function Wishlist() {
  const { db, today } = await loadDb();
  const snap = snapshot(db, today);
  const wishes = listWishes(db);
  const cats = listCategories(db);
  const open = wishes.filter((w) => !w.boughtTxnId);
  const bought = wishes.filter((w) => w.boughtTxnId);
  const ctx = { cashCents: snap.balances.cashTotalCents, bufferCents: snap.settings.emergencyBufferCents, savingsRateCents: snap.savingsRateCents, today };
  const months = Array.from({ length: 12 }, (_, i) => addMonths(monthOf(today), i));

  return (
    <>
      <PageTitle>Wishlist</PageTitle>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Cash available" cents={snap.balances.cashTotalCents} hint={snap.settings.emergencyBufferCents ? `Keeping ${formatMoney(snap.settings.emergencyBufferCents)} as a buffer` : 'No emergency buffer set'} />
        <Stat label="You save per month" cents={snap.savingsRateCents} tone="auto" hint="Average of the last 3 full months" />
        <Stat label="Wishlist total" cents={open.reduce((s, w) => s + planCents(w), 0)} hint={`${open.length} item${open.length === 1 ? '' : 's'}${open.some((w) => w.priceMaxCents != null) ? ' · price ranges count at their top' : ''}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card title="Add an item"><WishForm /></Card>
        <div className="space-y-4">
          {open.length === 0 && <Card><p className="text-sm text-stone-500">Your wishlist is empty.</p></Card>}
          {open.map((w) => <WishCard key={w.id} w={w} stats={wishlistStats(w, ctx)} months={months} cats={cats} />)}
          {bought.length > 0 && (
            <details className="rounded-xl border border-stone-200 bg-white p-4">
              <summary className="cursor-pointer text-sm font-medium text-stone-600">Bought ({bought.length})</summary>
              <ul className="mt-2 space-y-1 text-sm">
                {bought.map((w) => <li key={w.id} className="flex justify-between"><span>{w.name}</span><span>{formatMoney(paidCents(w, snap.txns))}</span></li>)}
              </ul>
            </details>
          )}
        </div>
      </div>
    </>
  );
}

function WishCard({ w, stats, months, cats }: { w: WishItem; stats: ReturnType<typeof wishlistStats>; months: string[]; cats: Category[] }) {
  const [pLabel, pClass] = PRIORITY[w.priority];
  const when = stats.affordableNow ? <span className="text-emerald-700">Affordable now</span>
    : stats.monthsToAfford == null ? <span className="text-red-600">Not at your current savings rate</span>
    : <span>In about {stats.monthsToAfford} month{stats.monthsToAfford === 1 ? '' : 's'}</span>;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{w.url ? <a href={w.url} target="_blank" rel="noreferrer" className="hover:underline">{w.name}</a> : w.name}</h3>
            <span className={`rounded px-1.5 py-0.5 text-xs ${pClass}`}>{pLabel}</span>
          </div>
          <div className="mt-1 text-sm text-stone-600">{when}</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold">{formatMoney(w.priceCents)}{w.priceMaxCents != null && <> – {formatMoney(w.priceMaxCents)}</>}</div>
          {w.priceMaxCents != null && <div className="text-xs text-stone-500">Figures below use {formatMoney(w.priceMaxCents)}</div>}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-stone-500">Balance if bought today</dt><dd className={stats.afterBuyCents < 0 ? 'text-red-600' : ''}>{formatMoney(stats.afterBuyCents)}</dd></div>
        {stats.perMonthForTargetCents != null && !stats.affordableNow && <div><dt className="text-xs text-stone-500">Save per month for {w.targetDate}</dt><dd>{formatMoney(stats.perMonthForTargetCents)}</dd></div>}
        {w.plannedMonth && <div><dt className="text-xs text-stone-500">Planned for</dt><dd>{monthLabel(w.plannedMonth)}</dd></div>}
      </dl>
      <div className="mt-4 flex flex-wrap items-end gap-4 border-t border-stone-100 pt-3">
        <form action={planWishAction} className="flex items-end gap-2">
          <input type="hidden" name="id" value={w.id} />
          <select name="plannedMonth" className="input w-auto py-1.5" defaultValue={w.plannedMonth ?? ''} aria-label="Plan for month">
            <option value="">Not planned</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <button className="btn-ghost">Plan</button>
        </form>
        <form action={buyWishAction} className="flex items-end gap-2">
          <input type="hidden" name="id" value={w.id} />
          <select name="account" className="input w-auto py-1.5" aria-label="Paid from"><option value="bank">Bank</option><option value="cash">Cash</option></select>
          <select name="categoryId" className="input w-auto py-1.5" defaultValue={cats.find((c) => c.name === 'Other')?.id} aria-label="Category">
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {w.priceMaxCents != null && <input name="paid" className="input w-28 py-1.5" inputMode="decimal" required defaultValue={centsToInput(w.priceMaxCents)} aria-label="Price paid" title="What you actually paid" />}
          <button className="btn-ghost">Mark bought</button>
        </form>
        <form action={deleteWishAction} className="ml-auto">
          <input type="hidden" name="id" value={w.id} />
          <button className="btn-danger">Remove</button>
        </form>
      </div>
    </Card>
  );
}
