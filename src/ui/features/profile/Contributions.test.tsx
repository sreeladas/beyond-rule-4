// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, it } from 'vitest';
import { loadSampleData } from '../../../ynab/load';
import { parseNote } from '../../../ynab/notes';
import { PlanContext } from '../../state/usePlan';
import {
  HouseholdContributions,
  PersonContributions,
  PersonPay,
} from './Contributions';

const account = (name: string, note: string) => ({
  id: name,
  name,
  savingsBalance: 0,
  settings: parseNote(note),
});

const snapshot = {
  ...loadSampleData(),
  accounts: [
    account('S TFSA', 'ff tfsa ff +m 500 ff limit 20000'),
    account('S RRSP', 'ff rrsp ff +m 1000 ff income 100000'),
    account('J TFSA', 'ff tfsa ff limit 5000'),
    account('Joint', 'ff taxable ff +m 200'),
  ],
};

const show = (token?: string) =>
  render(
    <PlanContext
      value={
        {
          token,
          snapshot,
          people: [{ name: 'S' }, { name: 'J' }],
          currency: 'CAD',
        } as ComponentProps<typeof PlanContext>['value']
      }
    >
      <PersonPay name="S" />
      <PersonContributions name="S" />
      <HouseholdContributions />
    </PlanContext>,
  );

const rows = (table: string) =>
  [
    ...screen.getByRole('table', { name: table }).querySelectorAll('tbody tr'),
  ].map((row) => [...row.children].map((cell) => cell.textContent));

afterEach(cleanup);

it('shows contributions and room for a person and the household', () => {
  show('token');

  expect(rows('Contributions')).toEqual([
    ['Tax-free', '$500', '$20,000'],
    ['Tax-deferred', '$1,000', 'Not set'],
    ['Taxable', '$0', 'No limit'],
    ['Total', '$1,500', ''],
  ]);
  expect(rows('Household contributions')).toEqual([
    ['Tax-free', '$500', '$25,000'],
    ['Tax-deferred', '$1,000', 'Not set'],
    ['Taxable', '$200', 'No limit'],
    ['Total', '$1,700', ''],
  ]);
});

it('shows income and take-home, or that they are not set', () => {
  show('token');

  expect(
    screen.getAllByRole('definition').map((amount) => amount.textContent),
  ).toEqual(['$100,000/yr', 'Not set']);
  screen.getByText('from S RRSP');
});

it('shows nothing until YNAB is connected', () => {
  show();

  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByText(/^Income/)).toBeNull();
});
