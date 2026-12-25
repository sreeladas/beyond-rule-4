// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  loadPlan,
  savePlan,
  type PlanChange,
  type SavedPlan,
} from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { usePlan } from '../../state/usePlan';
import { PlanChanges } from './PlanChanges';

const FiMonth = () => {
  const { forecast } = usePlan();
  return (
    <output>
      {forecast?.progress.goals.find(({ id }) => id === 'fi')?.month}
    </output>
  );
};

const inheritance: PlanChange = {
  id: 'inheritance',
  name: 'Inheritance',
  startDate: '2030-01-01',
  monthlySavingChange: 0,
  fixedPayment: false,
  annualSpendingChange: 0,
  oneTimeAmount: 500000,
  state: 'on',
};

const show = (saved: Partial<SavedPlan> = {}) => {
  savePlan({ ...loadPlan(), ...saved });
  render(
    <PlanProvider>
      <FiMonth />
      <PlanChanges />
    </PlanProvider>,
  );
};

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fiMonth = () => screen.getByRole('status', { hidden: true }).textContent;
const savedChanges = () => loadPlan().planChanges;

beforeEach(() => {
  localStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('adds a change once it has a name and start date, and moves the FI date', () => {
  show();
  const before = fiMonth();

  click('Add a change');
  click('One-time amount');
  type(/One-time amount/, '500000');
  type(/Name/, 'Inheritance');
  expect(savedChanges()).toEqual([]);

  type(/Start date/, '2030-01-01');
  expect(savedChanges()).toMatchObject([
    { name: 'Inheritance', startDate: '2030-01-01', oneTimeAmount: 500000 },
  ]);
  expect(fiMonth()).not.toBe(before);
});

it('leaves a change out of the FI date when it is off or compared', () => {
  show({ planChanges: [inheritance] });
  const withChange = fiMonth();

  click('Off');
  const without = fiMonth();
  expect(without).not.toBe(withChange);

  click('Compare');
  expect(fiMonth()).toBe(without);
  expect(savedChanges()).toMatchObject([{ state: 'compare' }]);
});

const swipe = (distance: number, end = fireEvent.pointerUp) => {
  const name = screen.getByText('Inheritance');
  const touch = { pointerType: 'touch', isPrimary: true };
  fireEvent.pointerDown(name, { ...touch, clientX: 200 });
  fireEvent.pointerMove(name, { ...touch, clientX: 200 + distance });
  end(name, { ...touch, clientX: 200 + distance });
};

const savedState = () => savedChanges()[0]!.state;

it('cycles on, compare, off with left swipes and back with right swipes', () => {
  show({ planChanges: [inheritance] });

  const afterSwipes = [-80, -80, -80, 80].map((distance) => {
    swipe(distance);
    return savedState();
  });
  expect(afterSwipes).toEqual(['compare', 'off', 'on', 'off']);
});

it('ignores short swipes, scrolling and swipes on an open change', () => {
  show({ planChanges: [inheritance] });

  swipe(-40);
  swipe(-80, fireEvent.pointerCancel);
  click('Edit Inheritance');
  swipe(-80);

  expect(savedState()).toBe('on');
});

it('moves to the next state with a tap', () => {
  show({ planChanges: [inheritance] });

  click('Inheritance is On. Change to Compare');

  expect(savedState()).toBe('compare');
});

it('says when a change is not counted, and asks before removing it', () => {
  show({ planChanges: [{ ...inheritance, startDate: '2026-12-23' }] });
  screen.getByText('Not counted');

  click('Edit Inheritance');
  screen.getByText(/Already started/);
  click('Remove Inheritance');
  expect(savedChanges()).toHaveLength(1);

  click('Yes, remove');
  expect(savedChanges()).toEqual([]);
});

it('shows the monthly amount of a change in progress as counted', () => {
  show({
    planChanges: [
      {
        ...inheritance,
        startDate: '2026-10-01',
        endDate: '2027-08-01',
        monthlySavingChange: -500,
      },
    ],
  });

  expect(screen.queryByText('Not counted')).toBeNull();
  screen.getByText(/500.*\/mo$/);

  click('Edit Inheritance');
  screen.getByText(/only the monthly amount counts/);
});

it('keeps Profile open while a retirement opened from the list is edited', () => {
  show({ people: [{ name: 'S', retirementDate: '2045-06-01' }] });

  click('Edit S in Profile');
  type(/Name/, 'Sam');
  type(/Retirement date/, '');
  type(/Retirement date/, '2046-06-01');

  expect(loadPlan().people).toEqual([
    { name: 'Sam', retirementDate: '2046-06-01' },
  ]);
});

it('starts closed on a phone and opens on tap', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  show();
  vi.unstubAllGlobals();
  const heading = screen.getByRole('button', { name: 'Plan changes' });
  expect(heading.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(heading);
  expect(heading.getAttribute('aria-expanded')).toBe('true');
});
