import { describe, it, expect } from 'vitest';
import { deriveExpense, defaultMyShare, validateShare } from '@/lib/domain/shared';

describe('deriveExpense (spec $100 electricity table)', () => {
  it('I paid in full: brother owes me half', () => {
    expect(deriveExpense({ amountCents: 10000, paidBy: 'me', myShareCents: 5000 }))
      .toEqual({ mySpendingCents: 5000, cashOutCents: 10000, tabDeltaCents: 5000 });
  });
  it('brother paid in full: I owe him half', () => {
    expect(deriveExpense({ amountCents: 10000, paidBy: 'brother', myShareCents: 5000 }))
      .toEqual({ mySpendingCents: 5000, cashOutCents: 0, tabDeltaCents: -5000 });
  });
  it('split: no tab change', () => {
    expect(deriveExpense({ amountCents: 10000, paidBy: 'split', myShareCents: 5000 }))
      .toEqual({ mySpendingCents: 5000, cashOutCents: 5000, tabDeltaCents: 0 });
  });
});

describe('defaultMyShare', () => {
  it('halves shared bills rounding up the odd cent, keeps personal in full', () => {
    expect(defaultMyShare(10001, true)).toBe(5001);
    expect(defaultMyShare(10001, false)).toBe(10001);
  });
});

describe('validateShare', () => {
  it('rejects a share above the total or below zero', () => {
    expect(validateShare(10000, 10001)).not.toBeNull();
    expect(validateShare(10000, -1)).not.toBeNull();
    expect(validateShare(10000, 10000)).toBeNull();
    expect(validateShare(10000, 0)).toBeNull();
  });
});
