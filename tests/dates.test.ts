import { describe, it, expect } from 'vitest';
import { clampDay, addMonths, completeMonthsBefore, monthsBetween, monthOf, lastDayOfMonth } from '@/lib/dates';

describe('dates', () => {
  it('clamps a day to the last day of short months', () => {
    expect(clampDay('2027-02', 31)).toBe('2027-02-28');
    expect(clampDay('2028-02', 31)).toBe('2028-02-29');
    expect(clampDay('2027-01', 5)).toBe('2027-01-05');
    expect(lastDayOfMonth('2027-04')).toBe(30);
  });
  it('adds months across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });
  it('lists complete months before today, oldest first', () => {
    expect(completeMonthsBefore('2026-12-06', 3)).toEqual(['2026-09', '2026-10', '2026-11']);
  });
  it('counts months between two months', () => {
    expect(monthsBetween('2026-12', '2027-03')).toBe(3);
    expect(monthOf('2026-12-06')).toBe('2026-12');
  });
});
