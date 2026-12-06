import { connection } from 'next/server';
import { getDb, type AppDb } from '@/lib/db/client';
import { generateDue } from '@/lib/repo/recurring';
import { todayLocal } from '@/lib/dates';

/**
 * Per-request DB access for Server Components: opts the render into request time
 * (required for synchronous SQLite under cacheComponents) and posts any due recurring entries.
 * Callers must sit inside a <Suspense> boundary.
 */
export async function loadDb(): Promise<{ db: AppDb; today: string }> {
  await connection();
  const db = getDb();
  const today = todayLocal();
  generateDue(db, today);
  return { db, today };
}
