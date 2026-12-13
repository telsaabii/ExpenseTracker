import { describe, it, expect } from 'vitest';
import { parseTxnForm, parseRuleForm, parseWishForm } from '@/lib/forms';

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe('parseTxnForm', () => {
  it('builds an expense', () => {
    const r = parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount: '12.50', account: 'cash', categoryId: '3', costType: 'variable' }));
    expect(r.errors).toEqual({});
    expect(r.txn).toMatchObject({ kind: 'expense', amountCents: 1250, account: 'cash', categoryId: 3, costType: 'variable' });
  });
  it('rejects bad amounts', () => {
    for (const amount of ['-5', 'abc', '0']) {
      expect(parseTxnForm(fd({ kind: 'expense', date: '2026-12-02', amount, account: 'bank', categoryId: '1', costType: 'fixed' })).errors.amount).toBeTruthy();
    }
  });
  it('rejects a transfer to the same account and a missing date', () => {
    expect(parseTxnForm(fd({ kind: 'transfer', date: '2026-12-02', amount: '20', account: 'bank', toAccount: 'bank' })).errors.toAccount).toBeTruthy();
    expect(parseTxnForm(fd({ kind: 'income', date: '', amount: '20', account: 'bank', source: 'Salary' })).errors.date).toBeTruthy();
  });
  it('builds income', () => {
    expect(parseTxnForm(fd({ kind: 'income', date: '2026-12-25', amount: '3000', account: 'bank', source: ' Salary ' })).txn)
      .toMatchObject({ kind: 'income', amountCents: 300000, source: 'Salary', categoryId: null });
  });
  it('treats unknown kinds (e.g. the removed settlement) as an expense', () => {
    expect(parseTxnForm(fd({ kind: 'settlement', date: '2026-12-25', amount: '60', account: 'cash', categoryId: '1', costType: 'fixed' })).txn?.kind).toBe('expense');
  });
});

describe('parseRuleForm', () => {
  it('builds a 3-monthly rent rule', () => {
    const r = parseRuleForm(fd({ kind: 'expense', name: 'Rent', amount: '975', account: 'bank', categoryId: '1', costType: 'fixed', dayOfMonth: '1', intervalMonths: '3', startDate: '2027-01-01' }));
    expect(r.errors).toEqual({});
    expect(r.rule).toMatchObject({ kind: 'expense', name: 'Rent', amountCents: 97500, dayOfMonth: 1, intervalMonths: 3, startDate: '2027-01-01', active: true });
  });
  it('defaults to monthly and rejects bad intervals and days', () => {
    expect(parseRuleForm(fd({ kind: 'income', amount: '3000', account: 'bank', source: 'Salary', dayOfMonth: '25', startDate: '2026-12-01' })).rule?.intervalMonths).toBe(1);
    expect(parseRuleForm(fd({ kind: 'income', name: 'Salary', amount: '3000', account: 'bank', source: 'Salary', dayOfMonth: '32', startDate: '2026-12-01' })).errors.dayOfMonth).toBeTruthy();
    expect(parseRuleForm(fd({ kind: 'income', name: 'Salary', amount: '3000', account: 'bank', dayOfMonth: '1', intervalMonths: '0', startDate: '2026-12-01' })).errors.intervalMonths).toBeTruthy();
    expect(parseRuleForm(fd({ kind: 'transfer', name: 'x', amount: '1', account: 'bank', dayOfMonth: '1', startDate: '2026-12-01' })).errors.kind).toBeTruthy();
  });
  it('names income rules after their source when no name is given', () => {
    expect(parseRuleForm(fd({ kind: 'income', amount: '3000', account: 'bank', source: 'Salary', dayOfMonth: '25', startDate: '2026-12-01' })).rule?.name).toBe('Salary');
  });
});

describe('parseWishForm', () => {
  it('builds an item with an exact price', () => {
    const r = parseWishForm(fd({ name: ' Laptop ', price: '900', priority: '1', targetDate: '2027-03-01', url: '' }));
    expect(r.errors).toEqual({});
    expect(r.wish).toEqual({ name: 'Laptop', priceCents: 90000, priceMaxCents: null, priority: 1, targetDate: '2027-03-01', plannedMonth: null, url: null, note: null });
  });
  it('builds an item with a price range', () => {
    expect(parseWishForm(fd({ name: 'Phone', price: '800', priceMax: '1,200.50' })).wish)
      .toMatchObject({ priceCents: 80000, priceMaxCents: 120050, priority: 2 });
  });
  it('treats a top price equal to the price as no range', () => {
    expect(parseWishForm(fd({ name: 'Phone', price: '800', priceMax: '800' })).wish?.priceMaxCents).toBeNull();
  });
  it('rejects a top price that is lower than the price or not an amount', () => {
    expect(parseWishForm(fd({ name: 'Phone', price: '800', priceMax: '700' })).errors.priceMax).toBeTruthy();
    expect(parseWishForm(fd({ name: 'Phone', price: '800', priceMax: 'abc' })).errors.priceMax).toBeTruthy();
  });
  it('rejects a missing name or price', () => {
    const r = parseWishForm(fd({ name: '', price: '' }));
    expect(r.errors.name).toBeTruthy();
    expect(r.errors.price).toBeTruthy();
    expect(r.wish).toBeUndefined();
  });
});
