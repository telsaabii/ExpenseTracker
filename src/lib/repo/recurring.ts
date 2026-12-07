import { asc, eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { recurringRules, settings, transactions } from '@/lib/db/schema';
import type { RecurringRule } from '@/lib/domain/types';
import { dueDates, ruleToTxn } from '@/lib/domain/recurring';
import { prevDay } from '@/lib/dates';

export type NewRule = Omit<RecurringRule, 'id'> & { id?: number };

export function listRules(db: AppDb): RecurringRule[] {
  return db.select().from(recurringRules).orderBy(asc(recurringRules.kind), asc(recurringRules.dayOfMonth)).all();
}

export function getRule(db: AppDb, id: number): RecurringRule | undefined {
  return db.select().from(recurringRules).where(eq(recurringRules.id, id)).get();
}

export function createRule(db: AppDb, r: NewRule): number {
  const { id: _ignored, ...values } = r;
  return db.insert(recurringRules).values(values).returning({ id: recurringRules.id }).get().id;
}

export function updateRule(db: AppDb, id: number, r: Partial<NewRule>): void {
  const { id: _ignored, ...values } = r;
  db.update(recurringRules).set(values).where(eq(recurringRules.id, id)).run();
}

/** Deletes the rule; its already-generated entries stay as normal transactions. */
export function deleteRule(db: AppDb, id: number): void {
  db.delete(recurringRules).where(eq(recurringRules.id, id)).run();
}

/**
 * Posts every missing occurrence up to `today` for active rules, then marks the rule
 * generated through today so deleted entries are never recreated. Returns rows inserted.
 */
export function generateDue(db: AppDb, today: string): number {
  return db.transaction((tx) => {
    const s = tx.select().from(settings).where(eq(settings.id, 1)).get();
    if (!s) return 0;
    let inserted = 0;
    for (const rule of tx.select().from(recurringRules).where(eq(recurringRules.active, true)).all()) {
      const last = rule.lastGeneratedDate ?? '';
      const beforeStart = prevDay(s.startDate); // entries on the start date itself count
      const after = last > beforeStart ? last : beforeStart;
      for (const d of dueDates(rule, after, today)) {
        const res = tx.insert(transactions).values(ruleToTxn(rule, d)).onConflictDoNothing().run();
        inserted += res.changes;
      }
      if (rule.lastGeneratedDate !== today) {
        tx.update(recurringRules).set({ lastGeneratedDate: today }).where(eq(recurringRules.id, rule.id)).run();
      }
    }
    return inserted;
  });
}
