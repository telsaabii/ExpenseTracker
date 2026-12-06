import { parseMoney } from '@/lib/money';
import { defaultMyShare, validateShare } from '@/lib/domain/shared';
import type { Account, CostType, PaidBy, RecurringRule, SettlementDir, Txn, TxnKind } from '@/lib/domain/types';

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
  const kind = oneOf<TxnKind>(str(fd, 'kind'), ['expense', 'income', 'transfer', 'settlement'], 'expense');
  const date = str(fd, 'date');
  if (!isDate(date)) errors.date = 'Pick a date';
  const amountCents = moneyField(fd, 'amount', errors);
  const account = oneOf<Account>(str(fd, 'account'), ['bank', 'cash'], 'bank');
  const note = str(fd, 'note') || null;

  const txn: NewTxn = {
    kind, date, amountCents, account, toAccount: null, categoryId: null, costType: null,
    paidBy: null, myShareCents: null, source: null, settlementDir: null, recurringRuleId: null, note,
  };

  if (kind === 'expense') {
    const categoryId = Number(str(fd, 'categoryId'));
    if (!Number.isInteger(categoryId) || categoryId <= 0) errors.categoryId = 'Pick a category';
    txn.categoryId = categoryId || null;
    txn.costType = oneOf<CostType>(str(fd, 'costType'), ['fixed', 'variable'], 'variable');
    if (fd.get('shared')) {
      txn.paidBy = oneOf<PaidBy>(str(fd, 'paidBy'), ['me', 'brother', 'split'], 'me');
      const rawShare = str(fd, 'myShare');
      const share = rawShare === '' ? defaultMyShare(amountCents, true) : parseMoney(rawShare);
      const err = share == null ? 'Enter your share like 50.00' : validateShare(amountCents, share);
      if (err) errors.myShare = err;
      txn.myShareCents = share ?? 0;
    } else {
      txn.paidBy = 'me';
      txn.myShareCents = amountCents;
    }
  } else if (kind === 'income') {
    txn.source = str(fd, 'source') || 'Other';
  } else if (kind === 'transfer') {
    txn.toAccount = account === 'bank' ? 'cash' : 'bank';
    const to = str(fd, 'toAccount');
    if (to && to === account) errors.toAccount = 'From and to must be different accounts';
  } else {
    txn.settlementDir = oneOf<SettlementDir>(str(fd, 'settlementDir'), ['brother_paid_me', 'i_paid_brother'], 'brother_paid_me');
  }

  return Object.keys(errors).length ? { errors } : { txn, errors };
}

export type NewRuleInput = Omit<RecurringRule, 'id' | 'lastGeneratedDate'>;

/** Recurring rule form = expense/income fields (no date) + name, day of month and start date. */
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
  const name = str(fd, 'name') || (kind === 'income' ? txn?.source ?? '' : '');
  if (!name) errors.name = 'Give it a name';
  if (Object.keys(errors).length || !txn) return { errors };
  return {
    errors,
    rule: {
      kind: kind as 'expense' | 'income', name, amountCents: txn.amountCents, account: txn.account,
      categoryId: txn.categoryId, costType: txn.costType, paidBy: txn.paidBy, myShareCents: txn.myShareCents,
      source: txn.source, dayOfMonth: day, startDate, active: true,
    },
  };
}
