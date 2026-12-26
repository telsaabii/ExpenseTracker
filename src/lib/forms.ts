import { parseMoney, parseSignedMoney } from '@/lib/money';
import type { ActualBalances } from '@/lib/domain/reconcile';
import type { Account, CostType, RecurringRule, Txn, TxnKind } from '@/lib/domain/types';
import type { NewWish } from '@/lib/repo/wishlist';

export type FieldErrors = Record<string, string>;
export type NewTxn = Omit<Txn, 'id'>;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const oneOf = <T extends string>(v: string, opts: readonly T[], dflt: T): T => (opts.includes(v as T) ? (v as T) : dflt);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Parses a positive money field; records an error under `key` when invalid. */
export function moneyField(fd: FormData, key: string, errors: FieldErrors, { allowZero = false } = {}): number {
  const cents = parseMoney(str(fd, key));
  if (cents == null) errors[key] = 'Enter an amount like 12.50';
  else if (!allowZero && cents === 0) errors[key] = 'Amount must be more than 0';
  return cents ?? 0;
}

/** Turns the transaction form into a validated transaction, or field errors. */
export function parseTxnForm(fd: FormData): { txn?: NewTxn; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const kind = oneOf<TxnKind>(str(fd, 'kind'), ['expense', 'income', 'transfer'], 'expense');
  const date = str(fd, 'date');
  if (!isDate(date)) errors.date = 'Pick a date';
  const amountCents = moneyField(fd, 'amount', errors);
  const account = oneOf<Account>(str(fd, 'account'), ['bank', 'cash'], 'bank');
  const note = str(fd, 'note') || null;

  const txn: NewTxn = {
    kind, date, amountCents, account, toAccount: null, categoryId: null, costType: null,
    source: null, recurringRuleId: null, note,
  };

  if (kind === 'expense') {
    const categoryId = Number(str(fd, 'categoryId'));
    if (!Number.isInteger(categoryId) || categoryId <= 0) errors.categoryId = 'Pick a category';
    txn.categoryId = categoryId || null;
    txn.costType = oneOf<CostType>(str(fd, 'costType'), ['fixed', 'variable'], 'variable');
  } else if (kind === 'income') {
    txn.source = str(fd, 'source') || 'Other';
  } else {
    txn.toAccount = account === 'bank' ? 'cash' : 'bank';
    const to = str(fd, 'toAccount');
    if (to && to === account) errors.toAccount = 'From and to must be different accounts';
  }

  return Object.keys(errors).length ? { errors } : { txn, errors };
}

export type NewRuleInput = Omit<RecurringRule, 'id' | 'lastGeneratedDate'>;

/** Recurring rule form = expense/income fields (no date) + name, day of month, repeat interval and start date. */
export function parseRuleForm(fd: FormData): { rule?: NewRuleInput; errors: FieldErrors } {
  const kind = str(fd, 'kind');
  const startDate = str(fd, 'startDate');
  const withDate = new FormData();
  fd.forEach((v, k) => withDate.set(k, v));
  withDate.set('date', startDate);
  const { txn, errors } = parseTxnForm(withDate);
  if (errors.date) { errors.startDate = 'Pick a start date'; delete errors.date; }
  if (kind !== 'expense' && kind !== 'income') errors.kind = 'Only expenses and income can repeat';
  const day = Number(str(fd, 'dayOfMonth'));
  if (!Number.isInteger(day) || day < 1 || day > 31) errors.dayOfMonth = 'Day must be 1–31';
  const rawInterval = str(fd, 'intervalMonths');
  const intervalMonths = rawInterval === '' ? 1 : Number(rawInterval);
  if (!Number.isInteger(intervalMonths) || intervalMonths < 1 || intervalMonths > 12) errors.intervalMonths = 'Repeat every 1–12 months';
  const name = str(fd, 'name') || (kind === 'income' ? txn?.source ?? '' : '');
  if (!name) errors.name = 'Give it a name';
  if (Object.keys(errors).length || !txn) return { errors };
  return {
    errors,
    rule: {
      kind: kind as 'expense' | 'income', name, amountCents: txn.amountCents, account: txn.account,
      categoryId: txn.categoryId, costType: txn.costType, source: txn.source,
      dayOfMonth: day, intervalMonths, startDate, active: true,
    },
  };
}

/** Turns the wishlist form into a validated item, or field errors. `priceMax` is optional: the top of a price range. */
export function parseWishForm(fd: FormData): { wish?: NewWish; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = str(fd, 'name');
  if (!name) errors.name = 'Give it a name';
  const priceCents = moneyField(fd, 'price', errors);
  let priceMaxCents: number | null = null;
  if (str(fd, 'priceMax')) {
    const max = moneyField(fd, 'priceMax', errors);
    if (!errors.priceMax && !errors.price && max < priceCents) errors.priceMax = 'Must be more than the price';
    else if (max > priceCents) priceMaxCents = max;
  }
  const priority = ([1, 2, 3] as const).find((p) => p === Number(str(fd, 'priority'))) ?? 2;
  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    wish: { name, priceCents, priceMaxCents, priority, targetDate: str(fd, 'targetDate') || null, plannedMonth: null, url: str(fd, 'url') || null, note: str(fd, 'note') || null },
  };
}

/** Balance check form: what is really in Bank and Cash. A blank account isn't checked, but at least one is needed. */
export function parseCheckForm(fd: FormData): { actual?: ActualBalances; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const read = (key: string) => {
    const raw = str(fd, key);
    if (!raw) return null;
    const cents = parseSignedMoney(raw);
    if (cents == null) errors[key] = 'Enter an amount like 12.50';
    return cents;
  };
  const actual = { bankCents: read('bank'), cashCents: read('cash') };
  if (Object.keys(errors).length) return { errors };
  if (actual.bankCents == null && actual.cashCents == null) return { errors: { form: 'Enter your Bank or Cash amount' } };
  return { actual, errors };
}
