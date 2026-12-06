import { sqliteTable, integer, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { Account, CostType, PaidBy, SettlementDir, TxnKind } from '@/lib/domain/types';

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  defaultCostType: text('default_cost_type').$type<CostType>().notNull(),
  monthlyBudgetCents: integer('monthly_budget_cents'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const recurringRules = sqliteTable('recurring_rules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind').$type<'expense' | 'income'>().notNull(),
  name: text('name').notNull(),
  amountCents: integer('amount_cents').notNull(),
  account: text('account').$type<Account>().notNull(),
  categoryId: integer('category_id').references(() => categories.id),
  costType: text('cost_type').$type<CostType>(),
  paidBy: text('paid_by').$type<PaidBy>(),
  myShareCents: integer('my_share_cents'),
  source: text('source'),
  dayOfMonth: integer('day_of_month').notNull(),
  startDate: text('start_date').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  lastGeneratedDate: text('last_generated_date'),
});

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind').$type<TxnKind>().notNull(),
  date: text('date').notNull(),
  amountCents: integer('amount_cents').notNull(),
  account: text('account').$type<Account>().notNull(),
  toAccount: text('to_account').$type<Account>(),
  categoryId: integer('category_id').references(() => categories.id),
  costType: text('cost_type').$type<CostType>(),
  paidBy: text('paid_by').$type<PaidBy>(),
  myShareCents: integer('my_share_cents'),
  source: text('source'),
  settlementDir: text('settlement_dir').$type<SettlementDir>(),
  recurringRuleId: integer('recurring_rule_id').references(() => recurringRules.id, { onDelete: 'set null' }),
  note: text('note'),
}, (t) => [uniqueIndex('txn_rule_date').on(t.recurringRuleId, t.date)]);

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  startDate: text('start_date').notNull(),
  bankOpeningCents: integer('bank_opening_cents').notNull().default(0),
  cashOpeningCents: integer('cash_opening_cents').notNull().default(0),
  tabOpeningCents: integer('tab_opening_cents').notNull().default(0),
  currency: text('currency').notNull().default('USD'),
  emergencyBufferCents: integer('emergency_buffer_cents').notNull().default(0),
  projectionMonths: integer('projection_months').notNull().default(6),
});

export const wishlist = sqliteTable('wishlist', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  priceCents: integer('price_cents').notNull(),
  priority: integer('priority').$type<1 | 2 | 3>().notNull().default(2),
  targetDate: text('target_date'),
  plannedMonth: text('planned_month'),
  url: text('url'),
  note: text('note'),
  boughtTxnId: integer('bought_txn_id').references(() => transactions.id, { onDelete: 'set null' }),
});
