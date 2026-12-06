import { describe, it, expect } from 'vitest';
import { createDb } from '@/lib/db/client';
import { seed } from '@/lib/db/seed';
import { categories, settings } from '@/lib/db/schema';

describe('createDb', () => {
  it('migrates and seeds 15 categories and one USD settings row', () => {
    const db = createDb(':memory:');
    expect(db.select().from(categories).all()).toHaveLength(15);
    const rows = db.select().from(settings).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].currency).toBe('USD');
    expect(rows[0].projectionMonths).toBe(6);
  });
  it('seeding twice does not duplicate', () => {
    const db = createDb(':memory:');
    seed(db);
    expect(db.select().from(categories).all()).toHaveLength(15);
    expect(db.select().from(settings).all()).toHaveLength(1);
  });
});
