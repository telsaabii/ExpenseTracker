import type { ReactNode } from 'react';
import { formatMoney } from '@/lib/money';

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="mb-3 text-sm font-semibold text-stone-700">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, cents, text, hint, tone }: { label: string; cents: number | null; text?: ReactNode; hint?: ReactNode; tone?: 'auto' | 'plain' }) {
  const color = tone === 'auto' && cents != null ? (cents < 0 ? 'text-red-600' : 'text-emerald-700') : 'text-stone-900';
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${color}`}>{text ?? (cents == null ? '—' : formatMoney(cents))}</div>
      {hint && <div className="mt-1 text-xs text-stone-500">{hint}</div>}
    </div>
  );
}

export function Money({ cents, signed = false }: { cents: number; signed?: boolean }) {
  const cls = signed ? (cents < 0 ? 'text-red-600' : 'text-emerald-700') : '';
  return <span className={`tabular-nums ${cls}`}>{signed && cents > 0 ? '+' : ''}{formatMoney(cents)}</span>;
}

export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {right}
    </div>
  );
}

export function Loading() {
  return <div className="animate-pulse text-sm text-stone-400">Loading…</div>;
}

export function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null;
}
