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
import { usePlan } from '../../state/usePlan';
import { SettingsDialog } from './SettingsDialog';

const FiMonth = () => {
  const { forecast } = usePlan();
  return (
    <output>
      {forecast?.progress.goals.find(({ id }) => id === 'fi')?.month}
    </output>
  );
};

const openSettings = () => {
  render(
    <PlanProvider>
      <FiMonth />
      <SettingsDialog />
    </PlanProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
};

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fiMonth = () =>
  screen.getByRole('status', { hidden: true }).textContent;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(cleanup);

it.each([
  [/Withdrawal rate/, '3.5', { withdrawalRatePercent: 3.5 }],
  [/Buffer on spending/, '10', { spendingBufferPercent: 10 }],
  [/Expected return/, '5', { annualReturnPercent: 5 }],
  [/Inflation \(/, '4', { inflationPercent: 4 }],
  [/Yearly contribution increase/, '3', { contributionGrowthPercent: 3 }],
])('moves the FI dates and saves a change to %s', (label, value, saved) => {
  openSettings();
  const before = fiMonth();

  type(label, value);
  expect(fiMonth()).not.toBe(before);
  expect(loadPlan().settings).toMatchObject(saved);
});

it.each(['', '0', '100'])('keeps the last valid rate when given "%s"', (value) => {
  openSettings();
  type(/Withdrawal rate/, '3.5');
  const before = fiMonth();

  type(/Withdrawal rate/, value);
  fireEvent.blur(screen.getByLabelText(/Withdrawal rate/));
  screen.getByText(/Enter a number from/);
  expect(fiMonth()).toBe(before);
  expect(loadPlan().settings.withdrawalRatePercent).toBe(3.5);
});
