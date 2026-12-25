// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PlanProvider } from '../../state/PlanProvider';
import { Levers } from './Levers';

const slider = (name: string) =>
  screen.getByRole<HTMLInputElement>('slider', { name });
const slide = (name: string, value: string) =>
  fireEvent.change(slider(name), { target: { value } });
const results = () =>
  screen.getAllByRole('definition').map((result) => result.textContent);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.setSystemTime(new Date(2026, 11, 24));
  render(
    <PlanProvider>
      <Levers />
    </PlanProvider>,
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('moves the FI date with each slider, and back again on reset', () => {
  expect(results()).toEqual(['March 2064', 'No change']);

  slide('Monthly contribution', '800');
  expect(results()[1]).toMatch(/sooner$/);

  slide('Monthly contribution', '200');
  expect(results()[1]).toMatch(/later$/);

  slide('Monthly contribution', '400');
  slide('Net worth today', '34000');
  expect(results()[1]).toMatch(/sooner$/);

  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(results()).toEqual(['March 2064', 'No change']);
  expect(slider('Net worth today').getAttribute('aria-valuetext')).toBe(
    '$17,000',
  );
});

it('keeps the tried amounts when closed, with Reset still there', () => {
  slide('Monthly contribution', '800');
  fireEvent.click(screen.getByRole('button', { name: 'What if?' }));
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeNull();
});

it('takes money out of one account, lowering net worth and moving the FI date', () => {
  fireEvent.click(screen.getByRole('button', { name: 'By account' }));

  slide('Tax-free', '0');
  expect(slider('Net worth today').getAttribute('aria-valuetext')).toBe(
    '$15,000',
  );
  expect(results()[1]).toMatch(/later$/);
});
