import { describe, it, expect } from 'vitest';
import { planCheck } from '@/lib/domain/reconcile';
import { createDb } from '@/lib/db/client';
import { saveBalanceCheck } from '@/lib/repo/reconcile';
import { listCategories } from '@/lib/repo/categories';
import { createTxn, listTxns } from '@/lib/repo/transactions';
import { updateSettings } from '@/lib/repo/settings';
import { snapshot } from '@/lib/snapshot';

const app = { bankCents: 100000, cashCents: 10000 };

describe('planCheck', () => {
  it('turns shortfalls into one expense per account', () => {
    expect(planCheck(app, { bankCents: 97000, cashCents: 6500 }, true)).toEqual({
      transfer: null,
      adjustments: [{ account: 'bank', kind: 'expense', amountCents: 3000 }, { account: 'cash', kind: 'expense', amountCents: 3500 }],
    });
  });
  it('plans nothing when the balances match', () => {
    expect(planCheck(app, app, true)).toEqual({ transfer: null, adjustments: [] });
  });
  it('leaves an unchecked account alone', () => {
    expect(planCheck(app, { bankCents: null, cashCents: 9000 }, true)).toEqual({
      transfer: null, adjustments: [{ account: 'cash', kind: 'expense', amountCents: 1000 }],
    });
  });
  it('treats extra money as income', () => {
    expect(planCheck(app, { bankCents: 105000, cashCents: null }, true).adjustments).toEqual([{ account: 'bank', kind: 'income', amountCents: 5000 }]);
  });
  it('sees a forgotten withdrawal, and only the rest as spending', () => {
    expect(planCheck(app, { bankCents: 80000, cashCents: 25000 }, true)).toEqual({
      transfer: { from: 'bank', to: 'cash', amountCents: 15000 },
      adjustments: [{ account: 'bank', kind: 'expense', amountCents: 5000 }],
    });
  });
  it('sees a forgotten deposit', () => {
    expect(planCheck(app, { bankCents: 104000, cashCents: 6000 }, true)).toEqual({
      transfer: { from: 'cash', to: 'bank', amountCents: 4000 }, adjustments: [],
    });
  });
  it('records spending and income separately when the transfer is declined', () => {
    expect(planCheck(app, { bankCents: 80000, cashCents: 30000 }, false)).toEqual({
      transfer: null,
      adjustments: [{ account: 'bank', kind: 'expense', amountCents: 20000 }, { account: 'cash', kind: 'income', amountCents: 20000 }],
    });
  });
});

describe('saveBalanceCheck', () => {
  const today = '2026-12-26';
  const setup = () => {
    const db = createDb(':memory:');
    updateSettings(db, { startDate: '2026-12-01', bankOpeningCents: 100000, cashOpeningCents: 10000 });
    return db;
  };

  it('makes the app match real life, as variable spending in an Untracked category', () => {
    const db = setup();
    saveBalanceCheck(db, { bankCents: 97000, cashCents: 6500 }, true, today);
    expect(snapshot(db, today).balances).toMatchObject({ bankCents: 97000, cashCents: 6500 });
    const cat = listCategories(db).find((c) => c.name === 'Untracked')!;
    expect(cat.defaultCostType).toBe('variable');
    expect(listTxns(db).every((t) => t.kind === 'expense' && t.categoryId === cat.id && t.costType === 'variable' && t.date === today)).toBe(true);
  });
  it('adds nothing when saved twice, and reuses the category', () => {
    const db = setup();
    saveBalanceCheck(db, { bankCents: 97000, cashCents: null }, true, today);
    saveBalanceCheck(db, { bankCents: 97000, cashCents: null }, true, today);
    expect(listTxns(db)).toHaveLength(1);
    saveBalanceCheck(db, { bankCents: 96000, cashCents: null }, true, today);
    expect(listCategories(db).filter((c) => c.name === 'Untracked')).toHaveLength(1);
    expect(listTxns(db)).toHaveLength(2);
  });
  it('records a forgotten withdrawal as a transfer', () => {
    const db = setup();
    saveBalanceCheck(db, { bankCents: 80000, cashCents: 30000 }, true, today);
    expect(listTxns(db)).toMatchObject([{ kind: 'transfer', account: 'bank', toAccount: 'cash', amountCents: 20000 }]);
    expect(snapshot(db, today).balances).toMatchObject({ bankCents: 80000, cashCents: 30000 });
  });
  it('records extra money as Untracked income', () => {
    const db = setup();
    saveBalanceCheck(db, { bankCents: 105000, cashCents: null }, true, today);
    expect(listTxns(db)).toMatchObject([{ kind: 'income', source: 'Untracked', account: 'bank', amountCents: 5000 }]);
  });
  it('ignores entries dated after today', () => {
    const db = setup();
    createTxn(db, { kind: 'transfer', date: '2027-01-01', amountCents: 20000, account: 'bank', toAccount: 'cash', categoryId: null, costType: null, source: null, recurringRuleId: null, note: null });
    saveBalanceCheck(db, { bankCents: 100000, cashCents: 10000 }, true, today);
    expect(listTxns(db)).toHaveLength(1);
  });
});
