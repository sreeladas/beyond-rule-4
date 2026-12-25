// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadPlan, savePlan } from '../../../storage/savedPlan';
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

// Recharts also leaves the last label it measured in a hidden span.
const AXIS_LABEL = { selector: 'tspan' };

const hoverOverLastMonth = () =>
  fireEvent.mouseMove(screen.getByRole('application', { hidden: true }), {
    clientX: RIGHT_EDGE,
    clientY: 50,
  });

const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 100)));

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

it('ends 5 years after FI, with the amounts for the month hovered', async () => {
  showChart();
  hoverOverLastMonth();
  const tooltip = (await screen.findByText('March 2069')).parentElement!;
  expect(tooltip.textContent).toBe(
    'March 2069Net worth$1,197,810FI$844,546',
  );
});

it('runs to a retirement later than that, naming the plan changes near the month hovered', async () => {
  const change = {
    monthlySavingChange: 0,
    fixedPayment: false,
    annualSpendingChange: 1200,
    oneTimeAmount: -5000,
    state: 'on' as const,
  };
  savePlan({
    ...loadPlan(),
    people: [{ name: 'S', retirementDate: '2075-01-01' }],
    planChanges: [
      { ...change, id: 'far', name: 'New roof', startDate: '2074-06-01' },
      { ...change, id: 'near', name: 'New car', startDate: '2074-10-01' },
    ],
  });
  showChart();
  hoverOverLastMonth();
  const label = (await screen.findByText('January 2075: S retires'))
    .parentElement!;
  expect(label.textContent).toBe(
    'January 2075October 2074: New carJanuary 2075: S retires',
  );
});

it('adds the lines that are off at first when they are turned on', async () => {
  savePlan({
    ...loadPlan(),
    people: [{ name: 'S', retirementDate: '2068-01-01' }],
  });
  showChart();
  for (const name of [
    'Contributions',
    'Returns',
    'Coast FI, 5 years earlier',
    'Coast FI, 5 years later',
  ]) {
    fireEvent.click(screen.getByRole('button', { name }));
  }
  hoverOverLastMonth();
  const tooltip = (await screen.findByText('March 2069')).parentElement!;
  expect(tooltip.textContent).toBe(
    'March 2069Net worth$1,151,204Contributions$99,926Returns$1,051,278FI$844,432Coast FI, 5 years earlier$844,432Coast FI$844,432Coast FI, 5 years later$651,519',
  );
});

it('splits net worth by the tax types held', async () => {
  showChart();
  fireEvent.click(
    screen.getByRole('button', { name: 'Net worth by tax type' }),
  );
  hoverOverLastMonth();
  const tooltip = (await screen.findByText('March 2069')).parentElement!;
  expect(tooltip.textContent).toBe(
    'March 2069Net worth$1,197,810FI$844,546Tax-free$34,873Taxable$1,162,936',
  );
});

it('makes room for the margins, which replace the tax types', async () => {
  showChart();
  const split = screen.getByRole('button', { name: 'Net worth by tax type' });
  const margins = screen.getByRole('button', { name: 'Net worth margins' });
  await screen.findByText('$1.2M', AXIS_LABEL);
  fireEvent.click(split);
  fireEvent.click(margins);
  await screen.findByText('$2.4M', AXIS_LABEL);
  expect(split.getAttribute('aria-pressed')).toBe('false');
  hoverOverLastMonth();
  const tooltip = (await screen.findByText('March 2069')).parentElement!;
  expect(tooltip.textContent).toBe(
    'March 2069Net worth$1,197,810FI$844,546',
  );

  fireEvent.click(split);
  expect(margins.getAttribute('aria-pressed')).toBe('false');
});

it('follows Years at Coast to FI, ignoring retirements', async () => {
  savePlan({
    ...loadPlan(),
    people: [{ name: 'S', retirementDate: '2068-01-01' }],
  });
  showChart();
  fireEvent.click(screen.getByRole('button', { name: 'Years at Coast' }));
  hoverOverLastMonth();
  const amount = await screen.findByText(/^\$83\d,\d{3}$/);
  expect(amount.parentElement!.textContent).toContain('Years at Coast');
});

it('keeps the month and ages open once the chart is tapped, until it is tapped again', async () => {
  savePlan({
    ...loadPlan(),
    people: [
      { name: 'S', birthdate: '1990-04-15' },
      { name: 'J', birthdate: '1992-03-15' },
    ],
  });
  showChart();
  const chart = screen.getByRole('application', { hidden: true });
  const lastMonth = { clientX: RIGHT_EDGE, clientY: 50 };
  hoverOverLastMonth();
  fireEvent.click(chart, lastMonth);
  fireEvent.mouseLeave(chart);
  await settle();
  screen.getByText('S is 78, J is 77');

  fireEvent.click(chart, lastMonth);
  fireEvent.mouseLeave(chart);
  await waitFor(() =>
    expect(screen.queryByText('S is 78, J is 77')).toBeNull(),
  );
});

it('shows all 60 years once a change to the plan puts FI out of reach', async () => {
  showChart();
  setExpectedReturn('0');
  hoverOverLastMonth();
  await screen.findByText('December 2086');
});
