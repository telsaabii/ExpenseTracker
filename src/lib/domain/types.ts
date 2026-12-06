export type Account = 'bank' | 'cash';
export type PaidBy = 'me' | 'brother' | 'split';
export type CostType = 'fixed' | 'variable';
export type TxnKind = 'expense' | 'income' | 'transfer' | 'settlement';
export type SettlementDir = 'brother_paid_me' | 'i_paid_brother';

export interface Txn {
  id: number; kind: TxnKind; date: string; amountCents: number; account: Account;
  toAccount: Account | null;           // transfer only
  categoryId: number | null; costType: CostType | null;   // expense only
  paidBy: PaidBy | null; myShareCents: number | null;     // expense only
  source: string | null;               // income only
  settlementDir: SettlementDir | null; // settlement only
  recurringRuleId: number | null; note: string | null;
}
export interface RecurringRule {
  id: number; kind: 'expense' | 'income'; name: string; amountCents: number; account: Account;
  categoryId: number | null; costType: CostType | null; paidBy: PaidBy | null; myShareCents: number | null;
  source: string | null; dayOfMonth: number; startDate: string; active: boolean;
  lastGeneratedDate: string | null;
}
export interface Settings {
  startDate: string; bankOpeningCents: number; cashOpeningCents: number; tabOpeningCents: number;
  currency: string; emergencyBufferCents: number; projectionMonths: number;
}
export interface Category { id: number; name: string; defaultCostType: CostType; monthlyBudgetCents: number | null; sortOrder: number; }
export interface WishItem { id: number; name: string; priceCents: number; priority: 1 | 2 | 3; targetDate: string | null; plannedMonth: string | null; url: string | null; note: string | null; boughtTxnId: number | null; }
