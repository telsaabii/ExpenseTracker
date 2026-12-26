/** Parse a user-typed dollar amount into integer cents. Returns null for invalid or negative input. */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[\s$,]/g, '');
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const dollars = Number(m[1]);
  const cents = Number((m[2] ?? '').padEnd(2, '0'));
  return dollars * 100 + cents;
}

/** Like parseMoney, but allows a leading minus (e.g. an overdrawn account). */
export function parseSignedMoney(input: string): number | null {
  const s = input.trim();
  const neg = s.startsWith('-');
  const cents = parseMoney(neg ? s.slice(1) : s);
  return cents != null && neg ? -cents : cents;
}

export function formatMoney(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

/** Cents → plain decimal string for form inputs, e.g. 1250 → "12.50". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
