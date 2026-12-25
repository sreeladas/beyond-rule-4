// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadPlan, savePlan } from '../../../storage/savedPlan';
import { savedToken } from '../../../ynab/signIn';
import { App } from '../../App';
import { PlanProvider } from '../../state/PlanProvider';

const SAMPLE_FI = '2%';
const HOME_FI = '100%';

const home = {
  id: 'home',
  name: 'Home',
  accounts: [
    {
      id: 'savings',
      name: 'Savings',
      type: 'otherAsset',
      balance: 5_000_000_000,
      closed: false,
      deleted: false,
    },
  ],
};

const month = (date: string, dollars: number) => ({
  month: date,
  categories: [{ id: 'food', activity: -dollars * 1000 }],
});

const withSpending = {
  ...home,
  category_groups: [
    { id: 'bills', name: 'Bills', hidden: false, deleted: false },
  ],
  categories: [
    {
      id: 'food',
      category_group_id: 'bills',
      name: 'Food',
      hidden: false,
      deleted: false,
    },
  ],
  months: [month('2026-12-01', 100), month('2026-11-01', 300)],
};

const signedInWithSavedBudget = (budgetId: string) => {
  const plan = loadPlan();
  savePlan({ ...plan, settings: { ...plan.settings, budgetId } });
  sessionStorage.setItem('ynab_access_token', 'token');
};

const ynabHasOnly = (plan: { id: string; name: string }) =>
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json({
      data: url.endsWith('/plans/home') ? { plan } : { plans: [plan] },
    }),
  );
const ynabHasOnlyHome = () => ynabHasOnly(home);

const openApp = () =>
  render(
    <PlanProvider>
      <App />
    </PlanProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('loads the saved budget without showing sample dates first', async () => {
  signedInWithSavedBudget('home');
  ynabHasOnlyHome();
  openApp();

  expect(screen.queryByText(SAMPLE_FI)).toBeNull();
  expect(await screen.findAllByText(HOME_FI)).not.toHaveLength(0);
});

it('shows the last budget at once after a reload, then the latest one', async () => {
  signedInWithSavedBudget('home');
  ynabHasOnlyHome();
  openApp();
  await screen.findAllByText(HOME_FI);
  cleanup();

  ynabHasOnly(withSpending);
  openApp();
  expect(screen.getAllByText(HOME_FI)).not.toHaveLength(0);
  await screen.findByText(/^Yearly spending: \$2,400\./);
});

it('asks for a budget when the saved one is gone, then remembers the choice', async () => {
  signedInWithSavedBudget('deleted');
  ynabHasOnlyHome();
  openApp();

  const menu = await screen.findByLabelText<HTMLSelectElement>('Budget');
  expect(menu.value).toBe('');
  expect(screen.queryByText('Progress to FI')).toBeNull();

  fireEvent.change(menu, { target: { value: 'home' } });
  expect(await screen.findAllByText(HOME_FI)).not.toHaveLength(0);
  expect(loadPlan().settings.budgetId).toBe('home');
});

it('returns to sample data when the sign-in has expired', async () => {
  signedInWithSavedBudget('home');
  vi.stubGlobal('fetch', async () =>
    Response.json(
      { error: { id: '401', name: 'unauthorized', detail: 'Unauthorized' } },
      { status: 401 },
    ),
  );
  openApp();

  await screen.findByText(/sign-in has expired/);
  screen.getByText(SAMPLE_FI);
  screen.getByRole('button', { name: 'Authorize with YNAB' });
  await waitFor(() => expect(savedToken()).toBeUndefined());
});

it('goes back to sample data after logging out', async () => {
  signedInWithSavedBudget('home');
  ynabHasOnlyHome();
  openApp();
  await screen.findAllByText(HOME_FI);

  fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
  screen.getByText(SAMPLE_FI);
  screen.getByRole('button', { name: 'Authorize with YNAB' });
  expect(sessionStorage).toHaveLength(0);
});

it('can try again after a failed load', async () => {
  signedInWithSavedBudget('home');
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  openApp();

  const retry = await screen.findByRole('button', { name: 'Try again' });
  ynabHasOnlyHome();
  fireEvent.click(retry);
  expect(await screen.findAllByText(HOME_FI)).not.toHaveLength(0);
});

it('does not download the budget again when only the list failed', async () => {
  signedInWithSavedBudget('home');
  let listFails = true;
  let budgetLoads = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('/plans/home')) {
      budgetLoads++;
      return Response.json({ data: { plan: home } });
    }
    if (listFails) throw new TypeError('Failed to fetch');
    return Response.json({ data: { plans: [home] } });
  });
  openApp();

  const retry = await screen.findByRole('button', { name: 'Try again' });
  listFails = false;
  fireEvent.click(retry);
  await screen.findByLabelText('Budget');
  expect(budgetLoads).toBe(1);
});

it('averages spending over the months chosen', async () => {
  signedInWithSavedBudget('home');
  ynabHasOnly(withSpending);
  openApp();
  await screen.findByText(/^Yearly spending: \$2,400\./);

  fireEvent.change(await screen.findByLabelText('Average spending over'), {
    target: { value: 'current' },
  });
  screen.getByText(/^Yearly spending: \$1,200\./);
  expect(loadPlan().settings.monthsToAverage).toBe('current');
});
