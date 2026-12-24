// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadPlan } from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { FiDates } from '../summary/FiDates';
import { SettingsDialog } from './SettingsDialog';

const openSettings = () => {
  render(
    <PlanProvider>
      <FiDates />
      <SettingsDialog />
    </PlanProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
};

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const dates = () =>
  screen
    .getAllByRole('definition', { hidden: true })
    .map((date) => date.textContent);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(cleanup);

it.each([
  [/Withdrawal rate/, '3.5', { withdrawalRatePercent: 3.5 }],
  [/Expected return/, '5', { annualReturnPercent: 5 }],
  [/Inflation \(/, '4', { inflationPercent: 4 }],
])('moves the FI dates and saves a change to %s', (label, value, saved) => {
  openSettings();
  const before = dates();

  type(label, value);
  expect(dates()).not.toEqual(before);
  expect(loadPlan().settings).toMatchObject(saved);
});

it.each(['', '0', '100'])('keeps the last valid rate when given "%s"', (value) => {
  openSettings();
  type(/Withdrawal rate/, '3.5');
  const before = dates();

  type(/Withdrawal rate/, value);
  fireEvent.blur(screen.getByLabelText(/Withdrawal rate/));
  screen.getByText(/Enter a number from/);
  expect(dates()).toEqual(before);
  expect(loadPlan().settings.withdrawalRatePercent).toBe(3.5);
});
