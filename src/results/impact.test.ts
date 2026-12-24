import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { START, testInput } from '../engine/testInput';
import { HORIZON_MONTHS } from './fi';
import { monthsLaterIfSpendingMore, monthsSoonerIfCut } from './impact';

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
  const [none, some, more] = monthsSoonerIfCut(saver, [0, 200, 800], returns);
  expect(none).toBe(0);
  expect(some!).toBeGreaterThan(0);
  expect(more!).toBeGreaterThan(some!);
});

it('pushes FI later the more is spent', () => {
  const [none, some, more] = monthsLaterIfSpendingMore(
    saver,
    [0, 250, 1000],
    returns,
  );
  expect(none).toBe(0);
  expect(some!).toBeGreaterThan(0);
  expect(more!).toBeGreaterThan(some!);
});

it('has no answer when FI is never reached', () => {
  const never = testInput({ months: HORIZON_MONTHS });
  expect(monthsLaterIfSpendingMore(never, [250], returns)).toEqual([null]);
});

it('keeps planned spending changes when spending more', () => {
  const planned = {
    ...saver,
    events: [
      {
        id: 'less',
        kind: 'spending' as const,
        month: START + 12,
        annualAmount: -12000,
      },
    ],
  };
  const [later] = monthsLaterIfSpendingMore(planned, [1000], returns);
  expect(later).toBeGreaterThan(0);
});
