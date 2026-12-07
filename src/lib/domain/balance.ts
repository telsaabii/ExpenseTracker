import type { Settings, Txn } from './types';
import { expenseOf } from './shared';

export interface Balances {
  bankCents: number; cashCents: number; cashTotalCents: number; tabCents: number; netCents: number;
}

/** Balances from openings (as of the start of settings.startDate) plus every movement dated on or after it. Earlier entries are history. */
export function computeBalances(s: Settings, txns: Txn[]): Balances {
  const acct = { bank: s.bankOpeningCents, cash: s.cashOpeningCents };
  let tab = s.tabOpeningCents;
  for (const t of txns) {
    if (t.date < s.startDate) continue;
    switch (t.kind) {
      case 'expense': {
        const e = expenseOf(t);
        acct[t.account] -= e.cashOutCents;
        tab += e.tabDeltaCents;
        break;
      }
      case 'income':
        acct[t.account] += t.amountCents;
        break;
      case 'transfer':
        acct[t.account] -= t.amountCents;
        if (t.toAccount) acct[t.toAccount] += t.amountCents;
        break;
      case 'settlement':
        if (t.settlementDir === 'brother_paid_me') { acct[t.account] += t.amountCents; tab -= t.amountCents; }
        else { acct[t.account] -= t.amountCents; tab += t.amountCents; }
        break;
    }
  }
  const cashTotalCents = acct.bank + acct.cash;
  return { bankCents: acct.bank, cashCents: acct.cash, cashTotalCents, tabCents: tab, netCents: cashTotalCents + tab };
}
