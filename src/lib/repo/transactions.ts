import { and, desc, eq, gte, lte } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { transactions } from '@/lib/db/schema';
import type { Txn } from '@/lib/domain/types';
import { lastDayOfMonth } from '@/lib/dates';

export type NewTxn = Omit<Txn, 'id'>;

/** Transactions newest first, optionally limited to one month (YYYY-MM). */
export function listTxns(db: AppDb, opts: { month?: string } = {}): Txn[] {
  const where = opts.month
    ? and(gte(transactions.date, `${opts.month}-01`), lte(transactions.date, `${opts.month}-${lastDayOfMonth(opts.month)}`))
    : undefined;
  return db.select().from(transactions).where(where).orderBy(desc(transactions.date), desc(transactions.id)).all();
}

export function getTxn(db: AppDb, id: number): Txn | undefined {
  return db.select().from(transactions).where(eq(transactions.id, id)).get();
}

export function createTxn(db: AppDb, t: NewTxn): number {
  return db.insert(transactions).values(t).returning({ id: transactions.id }).get().id;
}

export function updateTxn(db: AppDb, id: number, t: NewTxn): void {
  db.update(transactions).set(t).where(eq(transactions.id, id)).run();
}

export function deleteTxn(db: AppDb, id: number): void {
  db.delete(transactions).where(eq(transactions.id, id)).run();
}

export function listIncomeSources(db: AppDb): string[] {
  const rows = db.selectDistinct({ s: transactions.source }).from(transactions).where(eq(transactions.kind, 'income')).all();
  return rows.map((r) => r.s).filter((s): s is string => !!s).sort();
}
