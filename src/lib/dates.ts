const pad = (n: number) => String(n).padStart(2, '0');

/** Today's local calendar date as YYYY-MM-DD (not UTC). */
export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

function split(month: string): [number, number] {
  const [y, m] = month.split('-').map(Number);
  return [y, m];
}

export function addMonths(month: string, n: number): string {
  const [y, m] = split(month);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function lastDayOfMonth(month: string): number {
  const [y, m] = split(month);
  return new Date(y, m, 0).getDate();
}

export function clampDay(month: string, day: number): string {
  return `${month}-${pad(Math.min(day, lastDayOfMonth(month)))}`;
}

/** The n complete months before today's month, oldest first. */
export function completeMonthsBefore(today: string, n: number): string[] {
  const current = monthOf(today);
  return Array.from({ length: n }, (_, i) => addMonths(current, i - n));
}

export function monthsBetween(fromMonth: string, toMonth: string): number {
  const [y1, m1] = split(fromMonth);
  const [y2, m2] = split(toMonth);
  return (y2 * 12 + m2) - (y1 * 12 + m1);
}

export function monthLabel(month: string): string {
  const [y, m] = split(month);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

/** The calendar day before `date` (YYYY-MM-DD). */
export function prevDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const p = new Date(y, m - 1, d - 1);
  return `${p.getFullYear()}-${pad(p.getMonth() + 1)}-${pad(p.getDate())}`;
}
