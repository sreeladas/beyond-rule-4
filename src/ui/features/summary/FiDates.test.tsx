// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Settings } from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { usePlan } from '../../state/usePlan';
import { FiDates } from './FiDates';

const ChangeSettings = ({ changes }: { changes: Partial<Settings> }) => {
  const { dispatch } = usePlan();
  return (
    <button onClick={() => dispatch({ type: 'change-settings', changes })}>
      Change
    </button>
  );
};

const showDates = (changes: Partial<Settings> = {}) =>
  render(
    <PlanProvider>
      <FiDates />
      <ChangeSettings changes={changes} />
    </PlanProvider>,
  );

const dates = () =>
  screen.getAllByRole('definition').map((date) => date.textContent);

beforeEach(() => {
  localStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('shows full and lean FI dates for the sample data', () => {
  showDates();
  expect(dates()).toEqual(['March 2064', 'July 2062']);
});

it('updates the dates when the plan changes', () => {
  showDates({ annualReturnPercent: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'Change' }));
  expect(dates()).toEqual(['Not within 60 years', 'Not within 60 years']);
});
