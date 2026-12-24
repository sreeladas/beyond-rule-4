// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadPlan, savePlan } from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { ExpenseImpact } from './ExpenseImpact';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  localStorage.clear();
  sessionStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('shows what each expense adds to the FI date once opened', () => {
  savePlan({
    ...loadPlan(),
    people: [{ name: 'S', retirementDate: '2068-01-01' }],
  });
  render(
    <PlanProvider>
      <ExpenseImpact />
    </PlanProvider>,
  );
  expect(screen.queryByRole('table')).toBeNull();

  fireEvent.click(
    screen.getByRole('button', { name: 'Impact of each expense' }),
  );
  screen.getByText(/^Spending \$250 more a month moves FI .+ later/);
  const [, rent] = screen.getAllByRole('row');
  expect(rent!.textContent).toMatch(/^Rent\$1,400\d+ years/);

  fireEvent.focus(within(rent!).getByRole('button'));
  expect(screen.getByRole('tooltip').textContent).toMatch(
    /^Coast FI: .+ sooner$/,
  );
});
