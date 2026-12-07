import { describe, it, expect } from 'vitest';
import { computeBalances } from '@/lib/domain/balance';
import type { Settings } from '@/lib/domain/types';
import { txn } from './helpers';

const settings: Settings = {
  startDate: '2026-12-01', bankOpeningCents: 100000, cashOpeningCents: 5000, tabOpeningCents: 0,
  currency: 'USD', emergencyBufferCents: 0, projectionMonths: 6,
};

describe('computeBalances', () => {
  it('applies expenses, transfers and settlements after the start date only', () => {
    const txns = [
      txn({ kind: 'expense', date: '2026-11-20', amountCents: 99999, paidBy: 'me', myShareCents: 99999 }),
      txn({ kind: 'expense', date: '2026-12-02', amountCents: 120000, paidBy: 'me', myShareCents: 60000 }),
      txn({ kind: 'transfer', date: '2026-12-03', amountCents: 2000, account: 'bank', toAccount: 'cash' }),
      txn({ kind: 'settlement', date: '2026-12-04', amountCents: 60000, account: 'bank', settlementDir: 'brother_paid_me' }),
    ];
    expect(computeBalances(settings, txns)).toEqual({
      bankCents: 38000, cashCents: 7000, cashTotalCents: 45000, tabCents: 0, netCents: 45000,
    });
  });
  it('counts entries dated on the start date itself (balances are as of the start of that day)', () => {
    const txns = [txn({ kind: 'expense', date: '2026-12-01', amountCents: 7000, account: 'cash', paidBy: 'me', myShareCents: 7000 })];
    expect(computeBalances(settings, txns).cashCents).toBe(-2000);
  });
  it('counts income and i_paid_brother settlements, starting from the opening tab', () => {
    const s = { ...settings, tabOpeningCents: -3000 };
    const txns = [
      txn({ kind: 'income', date: '2026-12-05', amountCents: 300000, account: 'bank' }),
      txn({ kind: 'settlement', date: '2026-12-06', amountCents: 3000, account: 'cash', settlementDir: 'i_paid_brother' }),
    ];
    expect(computeBalances(s, txns)).toEqual({
      bankCents: 400000, cashCents: 2000, cashTotalCents: 402000, tabCents: 0, netCents: 402000,
    });
  });
});
