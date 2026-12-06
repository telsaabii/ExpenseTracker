import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { categories, settings } from './schema';
import type * as schema from './schema';
import type { CostType } from '@/lib/domain/types';
import { todayLocal } from '@/lib/dates';

const DEFAULT_CATEGORIES: [string, CostType][] = [
  ['Rent', 'fixed'], ['Electricity', 'variable'], ['Water', 'variable'], ['Internet', 'fixed'],
  ['Gas', 'variable'], ['Gym', 'fixed'], ['Transportation', 'variable'], ['Groceries', 'variable'],
  ['Eating Out', 'variable'], ['Phone', 'fixed'], ['Subscriptions', 'fixed'], ['Health', 'variable'],
  ['Clothing', 'variable'], ['Entertainment', 'variable'], ['Other', 'variable'],
];

export function seed(db: BetterSQLite3Database<typeof schema>): void {
  if (db.select().from(categories).limit(1).all().length === 0) {
    db.insert(categories).values(
      DEFAULT_CATEGORIES.map(([name, defaultCostType], i) => ({ name, defaultCostType, sortOrder: i })),
    ).run();
  }
  if (db.select().from(settings).limit(1).all().length === 0) {
    db.insert(settings).values({ id: 1, startDate: todayLocal() }).run();
  }
}
