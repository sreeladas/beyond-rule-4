import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { testInput } from '../engine/testInput';
import { HORIZON_MONTHS } from './fi';
import {
  monthsLaterIfSpendingMoreAndSavingTheSame,
  monthsSoonerIfCutAndSaved,
} from './impact';

const returns = steadyReturn('expected', 0.07, HORIZON_MONTHS);
const saver = testInput({
  months: HORIZON_MONTHS,
  accounts: [
    {
      owner: 'S',
      type: 'tax-free',
      balance: 100000,
      monthlyContribution: 2000,
    },
  ],
});

it('brings FI sooner the more is cut', () => {
  const [none, some, more] = monthsSoonerIfCutAndSaved(
    saver,
    [0, 200, 800],
    returns,
  );
  expect(none).toBe(0);
  expect(some!).toBeGreaterThan(0);
  expect(more!).toBeGreaterThan(some!);
});

it('pushes FI later the more is spent', () => {
  const [none, some, more] = monthsLaterIfSpendingMoreAndSavingTheSame(
    saver,
    [0, 250, 1000],
    returns,
  );
  expect(none).toBe(0);
  expect(some!).toBeGreaterThan(0);
  expect(more!).toBeGreaterThan(some!);
});
