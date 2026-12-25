import { expect, it } from 'vitest';
import { testInput } from '../engine/testInput';
import type { Account } from '../engine/types';
import { withTriedAmounts } from './tryAmounts';

const account = (
  type: Account['type'],
  balance: number,
  monthlyContribution: number,
): Account => ({ owner: 'S', type, balance, monthlyContribution });

it('keeps each account’s share when the totals change', () => {
  const input = testInput({
    accounts: [account('tax-free', 3000, 100), account('taxable', 1000, 300)],
  });

  expect(
    withTriedAmounts(input, { netWorth: 8000, monthlyContribution: 200 })
      .accounts,
  ).toEqual([account('tax-free', 6000, 50), account('taxable', 2000, 150)]);
});

it('counts amounts as taxable when no account has any to scale', () => {
  expect(
    withTriedAmounts(testInput(), { netWorth: 5000, monthlyContribution: 200 })
      .accounts,
  ).toEqual([
    {
      owner: 'household',
      type: 'taxable',
      balance: 5000,
      monthlyContribution: 0,
    },
    {
      owner: 'household',
      type: 'taxable',
      balance: 0,
      monthlyContribution: 200,
    },
  ]);
});
