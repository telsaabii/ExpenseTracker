import { eq } from 'drizzle-orm';
import type { AppDb } from '@/lib/db/client';
import { settings } from '@/lib/db/schema';
import type { Settings } from '@/lib/domain/types';

export function getSettings(db: AppDb): Settings {
  const { id: _id, ...s } = db.select().from(settings).where(eq(settings.id, 1)).get()!;
  return s;
}

export function updateSettings(db: AppDb, patch: Partial<Settings>): void {
  db.update(settings).set(patch).where(eq(settings.id, 1)).run();
}
