import { describe, it, expect } from 'vitest';
import { parseTxnForm } from '@/lib/forms';

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe('parseTxnForm', () => {
  it('builds a shared expense paid by the brother', () => {
    const r = parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '100', account: 'bank', categoryId: '2', costType: 'variable', shared: 'on', paidBy: 'brother', myShare: '50' }));
    expect(r.errors).toEqual({});
    expect(r.txn).toMatchObject({ kind: 'expense', amountCents: 10000, paidBy: 'brother', myShareCents: 5000, categoryId: 2, costType: 'variable' });
  });
  it('a personal expense is paid by me with full share', () => {
    const r = parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '12.50', account: 'cash', categoryId: '3', costType: 'variable' }));
    expect(r.txn).toMatchObject({ paidBy: 'me', myShareCents: 1250, account: 'cash' });
  });
  it('rejects bad amounts and a share above the total', () => {
    expect(parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '-5', account: 'bank', categoryId: '1', costType: 'fixed' })).errors.amount).toBeTruthy();
    expect(parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: 'abc', account: 'bank', categoryId: '1', costType: 'fixed' })).errors.amount).toBeTruthy();
    expect(parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '0', account: 'bank', categoryId: '1', costType: 'fixed' })).errors.amount).toBeTruthy();
    const r = parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '100', account: 'bank', categoryId: '1', costType: 'fixed', shared: 'on', paidBy: 'me', myShare: '150' }));
    expect(r.errors.myShare).toBeTruthy();
    expect(r.txn).toBeUndefined();
  });
  it('rejects a transfer to the same account and a missing date', () => {
    expect(parseTxnForm(fd({ kind: 'transfer', date: '2026-12-02', amount: '20', account: 'bank', toAccount: 'bank' })).errors.toAccount).toBeTruthy();
    expect(parseTxnForm(fd({ kind: 'income', date: '', amount: '20', account: 'bank', source: 'Salary' })).errors.date).toBeTruthy();
  });
  it('builds income and settlements', () => {
    expect(parseTxnForm(fd({ kind: 'income', date: '2026-12-25', amount: '3000', account: 'bank', source: ' Salary ' })).txn)
      .toMatchObject({ kind: 'income', amountCents: 300000, source: 'Salary', paidBy: null });
    expect(parseTxnForm(fd({ kind: 'settlement', date: '2026-12-25', amount: '60', account: 'cash', settlementDir: 'brother_paid_me' })).txn)
      .toMatchObject({ kind: 'settlement', settlementDir: 'brother_paid_me', amountCents: 6000 });
  });
});

import { parseRuleForm } from '@/lib/forms';

describe('parseRuleForm', () => {
  it('builds a shared rent rule from the transaction fields plus day and start date', () => {
    const r = parseRuleForm(fd({ kind: 'expense', name: 'Rent', amount: '1200', account: 'bank', categoryId: '1', costType: 'fixed', shared: 'on', paidBy: 'me', myShare: '600', dayOfMonth: '31', startDate: '2026-12-01' }));
    expect(r.errors).toEqual({});
    expect(r.rule).toMatchObject({ kind: 'expense', name: 'Rent', amountCents: 120000, paidBy: 'me', myShareCents: 60000, dayOfMonth: 31, startDate: '2026-12-01', active: true });
  });
  it('rejects an out-of-range day and non-income/expense kinds', () => {
    expect(parseRuleForm(fd({ kind: 'income', name: 'Salary', amount: '3000', account: 'bank', source: 'Salary', dayOfMonth: '32', startDate: '2026-12-01' })).errors.dayOfMonth).toBeTruthy();
    expect(parseRuleForm(fd({ kind: 'transfer', name: 'x', amount: '1', account: 'bank', dayOfMonth: '1', startDate: '2026-12-01' })).errors.kind).toBeTruthy();
  });
  it('names income rules after their source when no name is given', () => {
    expect(parseRuleForm(fd({ kind: 'income', amount: '3000', account: 'bank', source: 'Salary', dayOfMonth: '25', startDate: '2026-12-01' })).rule?.name).toBe('Salary');
  });
});
