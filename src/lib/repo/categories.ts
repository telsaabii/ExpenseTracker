import { asc, eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { categories } from '@/lib/db/schema';
import type { Category } from '@/lib/domain/types';

export function listCategories(db: AppDb): Category[] {
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)).all();
}

export function upsertCategory(db: AppDb, c: Omit<Category, 'id' | 'sortOrder'> & { id?: number; sortOrder?: number }): void {
  if (c.id) {
    const { id, ...rest } = c;
    db.update(categories).set(rest).where(eq(categories.id, id)).run();
  } else {
    const max = db.select().from(categories).all().reduce((m, x) => Math.max(m, x.sortOrder), 0);
    db.insert(categories).values({ ...c, sortOrder: c.sortOrder ?? max + 1 }).run();
  }
}
