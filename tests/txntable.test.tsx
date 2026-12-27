// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { txn } from './helpers';

vi.mock('@/app/transactions/actions', () => ({ deleteTxnAction: vi.fn() }));
import { TxnTable } from '@/app/transactions/TxnTable';

afterEach(cleanup);

const txns = [
  txn({ kind: 'income', date: '2026-03-20', amountCents: 9000, source: 'Salary' }),
  txn({ kind: 'income', date: '2026-03-10', amountCents: 500, source: 'Gift' }),
  txn({ kind: 'income', date: '2026-03-01', amountCents: 12000, source: 'Bonus' }),
];
const dates = () => screen.getAllByRole('row').slice(1).map((r) => r.querySelector('td')!.textContent);
const click = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const sortOf = (name: RegExp) => screen.getByRole('columnheader', { name }).getAttribute('aria-sort');

it('starts newest first', () => {
  render(<TxnTable txns={txns} categories={[]} startDate="2026-01-01" />);
  expect(dates()).toEqual(['03-20', '03-10', '03-01']);
  expect(sortOf(/date/i)).toBe('descending');
});

it('sorts by amount largest first, then flips on a second click', () => {
  render(<TxnTable txns={txns} categories={[]} startDate="2026-01-01" />);
  click(/amount/i);
  expect(dates()).toEqual(['03-01', '03-20', '03-10']);
  expect(sortOf(/amount/i)).toBe('descending');
  expect(sortOf(/date/i)).toBeNull();
  click(/amount/i);
  expect(dates()).toEqual(['03-10', '03-20', '03-01']);
  expect(sortOf(/amount/i)).toBe('ascending');
});

it('sorts names A to Z on the first click', () => {
  render(<TxnTable txns={txns} categories={[]} startDate="2026-01-01" />);
  click(/what/i);
  expect(dates()).toEqual(['03-01', '03-10', '03-20']);
});

it('keeps the chosen sort when passing through an empty month', () => {
  const { rerender } = render(<TxnTable txns={txns} categories={[]} startDate="2026-01-01" />);
  click(/amount/i);
  rerender(<TxnTable txns={[]} categories={[]} startDate="2026-01-01" />);
  expect(screen.getByText(/nothing logged/i)).toBeTruthy();
  rerender(<TxnTable txns={txns} categories={[]} startDate="2026-01-01" />);
  expect(dates()).toEqual(['03-01', '03-20', '03-10']);
});
