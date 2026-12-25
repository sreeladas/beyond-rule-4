// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  loadPlan,
  savePlan,
  type SavedPlan,
} from '../../../storage/savedPlan';
import { PlanProvider } from '../../state/PlanProvider';
import { CoreNumbers } from './CoreNumbers';

const show = (saved: Partial<SavedPlan> = {}) => {
  savePlan({ ...loadPlan(), ...saved });
  render(
    <PlanProvider>
      <CoreNumbers />
    </PlanProvider>,
  );
};

const goal = (name: RegExp) => screen.getByRole('button', { name });

const tooltip = () => screen.queryByRole('tooltip')?.textContent;

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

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

it('shows how far along each goal is, and whether it is on track', () => {
  show({ people: [{ name: 'S', retirementDate: '2068-01-01' }] });
  goal(/^Coast FI, 5 years later\s*45%\s*On track$/);
  goal(/^Coast FI\s*32%\s*On track$/);
  goal(/^Coast FI, 5 years earlier\s*23%$/);
  goal(/^FI\s*2%\s*On track$/);
});

const tap = (element: Element) => {
  const touch = { pointerType: 'touch' };
  fireEvent.pointerDown(element, touch);
  fireEvent.pointerUp(element, touch);
  fireEvent.click(element);
};

it('keeps the details of a tapped goal open until it is tapped again', () => {
  show({
    people: [
      { name: 'S', birthdate: '1990-04-15' },
      { name: 'J', birthdate: '1992-03-15' },
    ],
  });

  tap(goal(/^FI/));
  expect(tooltip()).toMatch(/\$836,120.*March 2064S is 73, J is 72/);

  fireEvent.scroll(document);
  expect(tooltip()).toMatch(/\$836,120/);

  tap(goal(/^FI/));
  expect(tooltip()).toBeUndefined();
});

it('closes the details of a tapped goal on a tap elsewhere', async () => {
  show();
  tap(goal(/^FI/));
  await act(() => new Promise((resolve) => setTimeout(resolve)));

  tap(document.body);

  expect(tooltip()).toBeUndefined();
});

it('says what to contribute to reach each goal in time', () => {
  show({ people: [{ name: 'S', retirementDate: '2060-01-01' }] });
  const expectTooltip = (name: RegExp, text: string) => {
    fireEvent.focus(goal(name));
    expect(tooltip()).toContain(text);
    fireEvent.blur(goal(name));
  };
  const onTime = 'Target retirementJanuary 2060Contribution required$585';
  expectTooltip(/^FI/, onTime);
  expectTooltip(/^Coast FI\s*\d/, onTime);
  expectTooltip(
    /5 years earlier/,
    'Target retirementJanuary 2055Contribution required$902',
  );
  expectTooltip(
    /5 years later/,
    'Target retirementJanuary 2065Contribution required$371',
  );
});

it('adds the buffer to what FI needs, not to spending', () => {
  const { settings } = loadPlan();
  show({ settings: { ...settings, spendingBufferPercent: 10 } });
  screen.getByText(
    'Yearly spending: $30,420, plus 10% buffer. Monthly contribution: $400',
  );
  fireEvent.focus(goal(/^FI/));
  expect(tooltip()).toMatch(/\$919,732/);
});

it('asks for a retirement date, then shows Coast without closing Profile', () => {
  show();
  fireEvent.click(
    screen.getByRole('button', { name: 'Add a retirement date' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Add person' }));
  type(/Name/, 'S');
  type(/Retirement date/, '2070-01-01');

  screen.getByRole('dialog');
  screen.getByText('Coast FI');
});

it('shows yearly spending after plan changes that alter it', () => {
  show({
    planChanges: [
      {
        id: 'child',
        name: 'Child',
        startDate: '2030-01-01',
        monthlySavingChange: 0,
        fixedPayment: false,
        annualSpendingChange: 6000,
        oneTimeAmount: 0,
        state: 'on',
      },
    ],
  });
  screen.getByText(
    'Yearly spending: $30,420, $36,420 after plan changes. Monthly contribution: $400',
  );
});
