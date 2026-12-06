'use client';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ProjectionPoint } from '@/lib/domain/projection';
import { formatMoney } from '@/lib/money';

const short = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleString('en-US', { month: 'short', year: '2-digit' });

export function ProjectionChart({ points, showWishlist, showTab, height = 320 }: {
  points: ProjectionPoint[]; showWishlist: boolean; showTab: boolean; height?: number;
}) {
  const data = points.map((p) => ({
    month: short(p.month),
    balance: p.balanceCents / 100,
    withWishlist: p.balanceWithWishlistCents / 100,
    ifSettled: p.netIfSettledCents / 100,
  }));
  const money = (v: number) => formatMoney(Math.round(v * 100));
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="#e7e5e4" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#78716c' }} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 12, fill: '#78716c' }} tickLine={false} axisLine={false} width={48} />
          <Tooltip formatter={(v) => money(Number(v))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <ReferenceLine y={0} stroke="#dc2626" strokeOpacity={0.4} />
          <Line type="monotone" dataKey="balance" name="Projected balance" stroke="#047857" strokeWidth={2.5} dot={false} />
          {showWishlist && <Line type="monotone" dataKey="withWishlist" name="With wishlist" stroke="#b45309" strokeWidth={2.5} dot={false} />}
          {showTab && <Line type="monotone" dataKey="ifSettled" name="If brother tab settled" stroke="#57534e" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
