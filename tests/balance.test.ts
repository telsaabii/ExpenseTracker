import { describe, it, expect } from 'vitest';
import { computeBalances, monthBalances } from '@/lib/domain/balance';
import type { Settings } from '@/lib/domain/types';
import { txn } from './helpers';

const settings: Settings = {
  startDate: '2026-12-01', bankOpeningCents: 100000, cashOpeningCents: 5000,
  currency: 'USD', emergencyBufferCents: 0, projectionMonths: 6,
};

describe('computeBalances', () => {
  it('applies expenses, income and transfers from the start date on; earlier entries are history', () => {
    const txns = [
      txn({ kind: 'expense', date: '2026-11-20', amountCents: 99999 }),
      txn({ kind: 'expense', date: '2026-12-02', amountCents: 60000 }),
      txn({ kind: 'transfer', date: '2026-12-03', amountCents: 2000, account: 'bank', toAccount: 'cash' }),
      txn({ kind: 'income', date: '2026-12-05', amountCents: 300000, account: 'bank' }),
    ];
    expect(computeBalances(settings, txns)).toEqual({ bankCents: 338000, cashCents: 7000, cashTotalCents: 345000 });
  });
  it('counts entries dated on the start date itself (balances are as of the start of that day)', () => {
    const txns = [txn({ kind: 'expense', date: '2026-12-01', amountCents: 7000, account: 'cash' })];
    expect(computeBalances(settings, txns).cashCents).toBe(-2000);
  });
});

describe('monthBalances', () => {
  const txns = [
    txn({ kind: 'expense', date: '2026-11-20', amountCents: 99999 }),
    txn({ kind: 'expense', date: '2026-12-02', amountCents: 60000 }),
    txn({ kind: 'transfer', date: '2026-12-03', amountCents: 2000, account: 'bank', toAccount: 'cash' }),
    txn({ kind: 'income', date: '2026-12-31', amountCents: 300000, account: 'bank' }),
    txn({ kind: 'expense', date: '2027-01-01', amountCents: 10000, account: 'cash' }),
    txn({ kind: 'expense', date: '2027-02-15', amountCents: 500 }),
  ];
  it('has no balance for months before the start month (history only)', () => {
    expect(monthBalances(settings, txns, '2026-11')).toEqual({ start: null, end: null });
  });
  it('starts the start month from the opening balances and ends it after that month’s entries', () => {
    expect(monthBalances(settings, txns, '2026-12')).toEqual({
      start: { bankCents: 100000, cashCents: 5000, cashTotalCents: 105000 },
      end: { bankCents: 338000, cashCents: 7000, cashTotalCents: 345000 },
    });
  });
  it('starts a later month where the previous one ended, ignoring later months', () => {
    expect(monthBalances(settings, txns, '2027-01')).toEqual({
      start: { bankCents: 338000, cashCents: 7000, cashTotalCents: 345000 },
      end: { bankCents: 338000, cashCents: -3000, cashTotalCents: 335000 },
    });
  });
  it('with a mid-month start date, entries earlier in that month do not move the balances', () => {
    const mid = { ...settings, startDate: '2026-12-10' };
    const t = [
      txn({ kind: 'expense', date: '2026-12-05', amountCents: 4000 }),
      txn({ kind: 'expense', date: '2026-12-10', amountCents: 1000 }),
    ];
    expect(monthBalances(mid, t, '2026-12')).toEqual({
      start: { bankCents: 100000, cashCents: 5000, cashTotalCents: 105000 },
      end: { bankCents: 99000, cashCents: 5000, cashTotalCents: 104000 },
    });
  });
});
