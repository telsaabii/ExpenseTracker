// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

vi.mock('@/app/recurring/actions', () => ({ saveRuleAction: vi.fn(async () => ({ errors: { amount: 'Enter an amount like 12.50' } })) }));
vi.mock('@/app/settings/actions', () => ({ saveSettingsAction: vi.fn(async () => ({ errors: { currency: 'Use a 3-letter code like USD' } })) }));
vi.mock('next/link', () => ({ default: (p: { children: React.ReactNode }) => <a>{p.children}</a> }));

import { RuleForm } from '@/app/recurring/RuleForm';
import { SettingsForm } from '@/app/settings/SettingsForm';

afterEach(cleanup);
const $ = <T extends Element>(c: HTMLElement, sel: string) => c.querySelector(sel) as unknown as T;

describe('forms keep user input after a validation error', () => {
  it('RuleForm keeps name, day and start date', async () => {
    const { container: c } = render(<RuleForm categories={[]} today="2026-12-06" />);
    fireEvent.change($<HTMLInputElement>(c, '#name'), { target: { value: 'Internet' } });
    fireEvent.change($<HTMLInputElement>(c, '#dayOfMonth'), { target: { value: '31' } });
    fireEvent.change($<HTMLInputElement>(c, '#startDate'), { target: { value: '2026-11-01' } });
    fireEvent.submit($<HTMLFormElement>(c, 'form'));
    await screen.findByText('Enter an amount like 12.50');
    await waitFor(() => {
      expect($<HTMLInputElement>(c, '#name').value).toBe('Internet');
      expect($<HTMLInputElement>(c, '#dayOfMonth').value).toBe('31');
      expect($<HTMLInputElement>(c, '#startDate').value).toBe('2026-11-01');
    });
  });
  it('SettingsForm keeps the edited bank balance', async () => {
    const s = { startDate: '2026-12-05', bankOpeningCents: 0, cashOpeningCents: 0, tabOpeningCents: 0, currency: 'USD', emergencyBufferCents: 0, projectionMonths: 6 };
    const { container: c } = render(<SettingsForm s={s} />);
    fireEvent.change($<HTMLInputElement>(c, '#bankOpening'), { target: { value: '2500' } });
    fireEvent.change($<HTMLInputElement>(c, '#currency'), { target: { value: 'U1' } });
    fireEvent.submit($<HTMLFormElement>(c, 'form'));
    await screen.findByText('Use a 3-letter code like USD');
    await waitFor(() => expect($<HTMLInputElement>(c, '#bankOpening').value).toBe('2500'));
  });
});
