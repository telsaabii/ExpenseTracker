// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/app/actions', () => ({ checkBalanceAction: save }));

import { BalanceCheck } from '@/app/BalanceCheck';
import { parseCheckForm } from '@/lib/forms';

afterEach(() => { cleanup(); save.mockReset(); });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('BalanceCheck', () => {
  it('previews untracked spending while typing', () => {
    render(<BalanceCheck bankCents={100000} cashCents={10000} />);
    type('Bank: actually have', '970');
    type('Cash: actually have', '65');
    expect(screen.getByRole('status').textContent).toContain('Untracked spending: $65.00');
  });
  it('has nothing to save until an amount differs', () => {
    render(<BalanceCheck bankCents={100000} cashCents={10000} />);
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    type('Bank: actually have', '1000');
    expect(button.disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('match');
    type('Bank: actually have', '999');
    expect(button.disabled).toBe(false);
  });
  it('suggests a transfer that can be declined', () => {
    render(<BalanceCheck bankCents={100000} cashCents={10000} />);
    type('Bank: actually have', '800');
    type('Cash: actually have', '300');
    expect(screen.getByRole('status').textContent).not.toContain('Untracked spending');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('status').textContent).toContain('Untracked spending: $200.00');
  });
  it('sends the typed amounts and keeps them after an error', async () => {
    save.mockResolvedValue({ errors: { form: 'Nope' } });
    render(<BalanceCheck bankCents={100000} cashCents={10000} />);
    type('Bank: actually have', '970');
    fireEvent.click(screen.getByRole('button'));
    await screen.findByText('Nope');
    const fd = save.mock.calls[0][1] as FormData;
    expect(fd.get('bank')).toBe('970');
    await waitFor(() => expect((screen.getByLabelText('Bank: actually have') as HTMLInputElement).value).toBe('970'));
  });
});

describe('parseCheckForm', () => {
  const fd = (o: Record<string, string>) => { const f = new FormData(); for (const k in o) f.set(k, o[k]); return f; };
  it('reads amounts, allowing an overdraft and a blank account', () => {
    expect(parseCheckForm(fd({ bank: '-20.50', cash: '' }))).toEqual({ actual: { bankCents: -2050, cashCents: null }, errors: {} });
  });
  it('rejects bad amounts and an empty form', () => {
    expect(parseCheckForm(fd({ bank: 'abc', cash: '5' })).errors.bank).toBeTruthy();
    expect(parseCheckForm(fd({ bank: '', cash: '' })).errors.form).toBeTruthy();
  });
});
