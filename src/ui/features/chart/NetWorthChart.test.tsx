// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PlanProvider } from '../../state/PlanProvider';
import { SettingsDialog } from '../settings/SettingsDialog';
import { NetWorthChart } from './NetWorthChart';

const showChart = () =>
  render(
    <PlanProvider>
      <NetWorthChart />
      <SettingsDialog />
    </PlanProvider>,
  );

const RIGHT_EDGE = 304;

const hoverOverLastMonth = () =>
  fireEvent.mouseMove(screen.getByRole('application', { hidden: true }), {
    clientX: RIGHT_EDGE,
    clientY: 50,
  });

const setExpectedReturn = (value: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.change(screen.getByLabelText(/Expected return/), {
    target: { value },
  });
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('ends 5 years after full FI, with the amounts for the month hovered', async () => {
  showChart();
  hoverOverLastMonth();
  const tooltip = (await screen.findByText('March 2069')).parentElement!;
  expect(tooltip.textContent).toBe(
    'March 2069Net worth$1,197,810Full FI$844,546Lean FI$751,262',
  );
});

it('shows all 60 years once a change to the plan puts full FI out of reach', async () => {
  showChart();
  setExpectedReturn('0');
  hoverOverLastMonth();
  await screen.findByText('December 2086');
});
