// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PlanProvider } from '../state/PlanProvider';
import { ThemeSwitch } from './ThemeSwitch';

const openApp = () =>
  render(
    <PlanProvider>
      <ThemeSwitch />
    </PlanProvider>,
  );

const isDark = () => document.documentElement.classList.contains('dark');

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('starts dark and remembers a switch to light', () => {
  openApp();
  expect(isDark()).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(isDark()).toBe(false);

  cleanup();
  document.documentElement.classList.add('dark');
  openApp();
  expect(isDark()).toBe(false);
});
