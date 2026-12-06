import { describe, it, expect } from 'vitest';
import { parseMoney, formatMoney } from '@/lib/money';

describe('parseMoney', () => {
  it('parses whole and decimal dollar amounts to cents', () => {
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney(' $1,200.00 ')).toBe(120000);
    expect(parseMoney('0.07')).toBe(7);
  });
  it('rejects empty, non-numeric, negative and over-precise input', () => {
    for (const bad of ['', 'abc', '-5', '1.234', '1.2.3']) expect(parseMoney(bad)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('formats cents as USD', () => {
    expect(formatMoney(120000)).toBe('$1,200.00');
    expect(formatMoney(-500)).toBe('-$5.00');
  });
});
