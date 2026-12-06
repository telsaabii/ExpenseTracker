import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema';
import { seed } from './seed';

export type AppDb = BetterSQLite3Database<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), 'drizzle');
const DB_FILE = process.env.EXPENSES_DB ?? path.join(process.cwd(), 'data', 'expenses.db');

export function createDb(file: string): AppDb {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  seed(db);
  return db;
}

const g = globalThis as unknown as { __expenseDb?: AppDb };

/** App-wide connection to data/expenses.db, cached across dev hot reloads. */
export function getDb(): AppDb {
  if (!g.__expenseDb) g.__expenseDb = createDb(DB_FILE);
  return g.__expenseDb;
}
