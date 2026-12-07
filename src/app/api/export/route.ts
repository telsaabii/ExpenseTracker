import { connection } from 'next/server';
import { getDb } from '@/lib/db/client';
import { listTxns } from '@/lib/repo/transactions';
import { listCategories } from '@/lib/repo/categories';

const esc = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dollars = (c: number | null) => (c == null ? '' : (c / 100).toFixed(2));

export async function GET() {
  await connection();
  const db = getDb();
  const cats = new Map(listCategories(db).map((c) => [c.id, c.name]));
  const header = ['id', 'date', 'kind', 'amount', 'account', 'to_account', 'category', 'cost_type', 'source', 'recurring_rule_id', 'note'];
  const rows = listTxns(db).reverse().map((t) => [
    t.id, t.date, t.kind, dollars(t.amountCents),
    t.account, t.toAccount, t.categoryId != null ? cats.get(t.categoryId) : '', t.costType,
    t.source, t.recurringRuleId, t.note,
  ].map(esc).join(','));
  return new Response([header.join(','), ...rows].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="transactions.csv"' },
  });
}
