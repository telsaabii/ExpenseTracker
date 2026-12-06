import Link from 'next/link';
import { addMonths, monthLabel } from '@/lib/dates';

export function MonthPicker({ month, basePath }: { month: string; basePath: string }) {
  return (
    <div className="flex items-center gap-2">
      <Link className="btn-ghost" href={`${basePath}?month=${addMonths(month, -1)}`} aria-label="Previous month">←</Link>
      <span className="min-w-36 text-center font-medium">{monthLabel(month)}</span>
      <Link className="btn-ghost" href={`${basePath}?month=${addMonths(month, 1)}`} aria-label="Next month">→</Link>
    </div>
  );
}
