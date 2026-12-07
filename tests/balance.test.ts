import { describe, it, expect } from 'vitest';
import { computeBalances } from '@/lib/domain/balance';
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
