import type { Txn } from '@/lib/domain/types';

let nextId = 1;
/** Build a Txn with nulls for every field the test doesn't care about. */
export function txn(p: Partial<Txn> & Pick<Txn, 'kind' | 'date' | 'amountCents'>): Txn {
  return {
    id: nextId++, account: 'bank', toAccount: null, categoryId: null, costType: null,
    paidBy: null, myShareCents: null, source: null, settlementDir: null,
    recurringRuleId: null, note: null, ...p,
  };
}
