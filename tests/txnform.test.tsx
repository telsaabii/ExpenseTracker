// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

vi.mock('@/app/transactions/actions', () => ({
  saveTxnAction: vi.fn(async () => ({ errors: { categoryId: 'Pick a category' } })),
}));
vi.mock('next/link', () => ({ default: (p: { children: React.ReactNode }) => <a>{p.children}</a> }));

import { TxnForm } from '@/app/transactions/TxnForm';
import type { Category } from '@/lib/domain/types';

const cats: Category[] = [{ id: 1, name: 'Rent', defaultCostType: 'fixed', monthlyBudgetCents: null, sortOrder: 0 }];

afterEach(cleanup);

describe('TxnForm after a validation error', () => {
  it('keeps the amount, date, account and note the user entered', async () => {
    const { container } = render(<TxnForm categories={cats} sources={[]} today="2026-12-06" />);
    const q = <T extends Element>(sel: string) => container.querySelector(sel) as unknown as T;
    fireEvent.change(q<HTMLInputElement>('#amount'), { target: { value: '500' } });
    fireEvent.change(q<HTMLInputElement>('#date'), { target: { value: '2026-12-02' } });
    fireEvent.change(q<HTMLSelectElement>('#account'), { target: { value: 'cash' } });
    fireEvent.change(q<HTMLInputElement>('#note'), { target: { value: 'groceries run' } });
    fireEvent.submit(q<HTMLFormElement>('form'));
    await screen.findByText('Pick a category');
    await waitFor(() => {
      expect(q<HTMLInputElement>('#amount').value).toBe('500');
      expect(q<HTMLInputElement>('#date').value).toBe('2026-12-02');
      expect(q<HTMLSelectElement>('#account').value).toBe('cash');
      expect(q<HTMLInputElement>('#note').value).toBe('groceries run');
    });
  });
  it('has no brother / shared-bill fields', () => {
    const { container } = render(<TxnForm categories={cats} sources={[]} today="2026-12-06" />);
    expect(container.querySelector('input[name="shared"], #paidBy, #myShare')).toBeNull();
    expect(container.textContent).not.toMatch(/brother/i);
  });
});

describe('TxnForm kind switching', () => {
  it('switches to Transfer and back without React controlled/uncontrolled warnings', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { getByText } = render(<TxnForm categories={cats} sources={[]} today="2026-12-07" />);
    fireEvent.click(getByText('Transfer'));
    fireEvent.click(getByText('Expense'));
    const msgs = errors.mock.calls.map((c) => String(c[0]));
    errors.mockRestore();
    expect(msgs.filter((m) => /uncontrolled|controlled input/i.test(m))).toEqual([]);
  });
});
