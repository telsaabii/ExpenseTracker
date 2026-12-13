export type Account = 'bank' | 'cash';
export type CostType = 'fixed' | 'variable';
export type TxnKind = 'expense' | 'income' | 'transfer';

export interface Txn {
  id: number; kind: TxnKind; date: string; amountCents: number; account: Account;
  toAccount: Account | null;           // transfer only
  categoryId: number | null; costType: CostType | null;   // expense only
  source: string | null;               // income only
  recurringRuleId: number | null; note: string | null;
}
export interface RecurringRule {
  id: number; kind: 'expense' | 'income'; name: string; amountCents: number; account: Account;
  categoryId: number | null; costType: CostType | null;
  source: string | null; dayOfMonth: number;
  /** 1 = monthly, 3 = every 3 months, 12 = yearly. Due months are counted from the start date's month. */
  intervalMonths: number;
  startDate: string; active: boolean;
  lastGeneratedDate: string | null;
}
export interface Settings {
  startDate: string; bankOpeningCents: number; cashOpeningCents: number;
  currency: string; emergencyBufferCents: number; projectionMonths: number;
}
export interface Category { id: number; name: string; defaultCostType: CostType; monthlyBudgetCents: number | null; sortOrder: number; }
/** `priceCents` is the price, or the low end when `priceMaxCents` (the top of a price range) is set. */
export interface WishItem { id: number; name: string; priceCents: number; priceMaxCents: number | null; priority: 1 | 2 | 3; targetDate: string | null; plannedMonth: string | null; url: string | null; note: string | null; boughtTxnId: number | null; }
