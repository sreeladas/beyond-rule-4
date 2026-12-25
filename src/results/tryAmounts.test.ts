import { expect, it } from 'vitest';
import { testInput } from '../engine/testInput';
import type { Account } from '../engine/types';
import { tryBalance, withTriedAmounts } from './tryAmounts';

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

it('moves one account’s balance, then scales the new mix with the total', () => {
  const input = testInput({
    accounts: [
      account('tax-free', 3000, 0),
      account('tax-free', 0, 100),
      account('taxable', 1000, 0),
    ],
  });
  const actual = [account('tax-free', 3000, 100), account('taxable', 1000, 0)];
  const taxFree = actual[0]!;

  const withdrawn = tryBalance(actual, {}, taxFree, 500);
  expect(withTriedAmounts(input, withdrawn).accounts).toEqual([
    account('tax-free', 500, 100),
    account('taxable', 1000, 0),
  ]);

  const scaled = { ...withdrawn, netWorth: 3000 };
  expect(withTriedAmounts(input, scaled).accounts).toEqual([
    account('tax-free', 1000, 100),
    account('taxable', 2000, 0),
  ]);
  expect(
    withTriedAmounts(input, tryBalance(actual, scaled, taxFree, 0)).accounts,
  ).toEqual([account('tax-free', 0, 100), account('taxable', 2000, 0)]);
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
