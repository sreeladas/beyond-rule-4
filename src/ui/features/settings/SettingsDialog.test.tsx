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
import { CoreNumbers } from '../summary/CoreNumbers';
import { SettingsDialog } from './SettingsDialog';

const openSettings = () => {
  render(
    <PlanProvider>
      <CoreNumbers />
      <SettingsDialog />
    </PlanProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
};

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fiDate = () =>
  screen.getByText('FI', { selector: 'dt' }).nextElementSibling!.textContent;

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
  const before = fiDate();

  type(label, value);
  expect(fiDate()).not.toBe(before);
  expect(loadPlan().settings).toMatchObject(saved);
});

it.each(['', '0', '100'])('keeps the last valid rate when given "%s"', (value) => {
  openSettings();
  type(/Withdrawal rate/, '3.5');
  const before = fiDate();

  type(/Withdrawal rate/, value);
  fireEvent.blur(screen.getByLabelText(/Withdrawal rate/));
  screen.getByText(/Enter a number from/);
  expect(fiDate()).toBe(before);
  expect(loadPlan().settings.withdrawalRatePercent).toBe(3.5);
});
