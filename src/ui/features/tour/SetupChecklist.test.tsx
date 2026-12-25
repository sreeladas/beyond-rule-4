// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  loadPlan,
  savePlan,
  type SavedPlan,
} from '../../../storage/savedPlan';
import { loadSampleData } from '../../../ynab/load';
import { PlanProvider } from '../../state/PlanProvider';
import { usePlan } from '../../state/usePlan';
import { PlanChanges } from '../plan-changes/PlanChanges';
import { SettingsDialog } from '../settings/SettingsDialog';
import { SetupChecklist } from './SetupChecklist';

const LoadBudget = () => {
  const { dispatch } = usePlan();
  return (
    <button
      onClick={() =>
        dispatch({ type: 'replace-snapshot', snapshot: loadSampleData() })
      }
    >
      Load budget
    </button>
  );
};

const show = (saved: Partial<SavedPlan> = {}) => {
  savePlan({ ...loadPlan(), ...saved });
  render(
    <PlanProvider>
      <LoadBudget />
      <SettingsDialog />
      <SetupChecklist />
      <PlanChanges />
    </PlanProvider>,
  );
};

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const progress = () =>
  screen.queryAllByRole('img').map((icon) => icon.getAttribute('aria-label'));

const setUp: Partial<SavedPlan> = {
  people: [{ name: 'S', birthdate: '1990-06-15' }],
  planChanges: [
    {
      id: 'raise',
      name: 'Raise',
      startDate: '2030-01-01',
      monthlySavingChange: 100,
      fixedPayment: false,
      annualSpendingChange: 0,
      oneTimeAmount: 0,
      state: 'on',
    },
  ],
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

it('offers the steps, and does not count sample data as set up', () => {
  show();
  expect(progress()).toEqual([]);

  click('Show steps');
  expect(progress()).toEqual(['To do', 'To do', 'To do', 'To do']);
});

it('stays open after signing in to YNAB, and ticks off what is done', () => {
  show(setUp);
  click('Show steps');
  expect(progress()).toEqual(['To do', 'To do', 'Done', 'Done']);
  cleanup();

  sessionStorage.setItem('ynab_access_token', 'token');
  show();
  expect(progress()).toEqual(['To do', 'To do', 'Done', 'Done']);

  click('Load budget');
  expect(progress()).toEqual(['Done', 'Done', 'Done', 'Done']);
  screen.getByText('You’re all set');
});

it('comes back from Settings after being hidden', () => {
  show(setUp);
  click('No thanks');
  click('Settings');
  click('Show setup steps');

  expect(progress()).toEqual(['To do', 'To do', 'Done', 'Done']);
  click('Hide');
  expect(progress()).toEqual([]);
});

it('is not offered again once turned down', () => {
  show();
  click('No thanks');
  expect(screen.queryByText('Set up your forecast')).toBeNull();
  cleanup();

  show();
  expect(screen.queryByText('Set up your forecast')).toBeNull();
});

it('is not offered when everything is already set up', () => {
  sessionStorage.setItem('ynab_access_token', 'token');
  show(setUp);
  click('Load budget');

  expect(screen.queryByText('Set up your forecast')).toBeNull();
});

it('waits for the budget only when every other step is done', () => {
  const { settings } = loadPlan();
  const loading = { settings: { ...settings, budgetId: 'home' } };
  sessionStorage.setItem('ynab_access_token', 'token');

  show({ ...setUp, ...loading });
  expect(screen.queryByText('Set up your forecast')).toBeNull();
  cleanup();

  show({ ...loading, people: [] });
  screen.getByText('Set up your forecast');
});

it('opens Plan changes from its step on a phone', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  show();
  vi.unstubAllGlobals();
  click('Show steps');
  expect(screen.queryByRole('button', { name: 'Add a change' })).toBeNull();

  fireEvent.click(screen.getByRole('link', { name: 'Go to Plan changes' }));
  screen.getByRole('button', { name: 'Add a change' });
});
