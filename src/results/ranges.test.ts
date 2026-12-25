import { describe, expect, it } from 'vitest';
import { lowHighReturns } from '../engine/returns';
import { START, testInput } from '../engine/testInput';
import type { EngineEvent } from '../engine/types';
import { monthsFiIsDelayedBy, fiRange, netWorthRangeByMonth } from './ranges';

const saver = testInput({
  accounts: [
    {
      owner: 'S',
      type: 'tax-free',
      balance: 100000,
      monthlyContribution: 2000,
    },
  ],
});
const model = lowHighReturns(0.07);

const downPayment: EngineEvent = {
  id: 'house',
  kind: 'one-time',
  month: START + 24,
  amount: -60000,
};

describe('fiRange', () => {
  it('runs from high returns to low returns', () => {
    const { earliest, expected, latest } = fiRange(saver, model);
    expect(earliest!).toBeLessThan(expected!);
    expect(expected!).toBeLessThan(latest!);
  });

  it('has no latest date when a path never gets there', () => {
    const coasting = testInput({
      accounts: [
        {
          owner: 'S',
          type: 'tax-free',
          balance: 100000,
          monthlyContribution: 0,
        },
      ],
    });
    const range = fiRange(coasting, lowHighReturns(0.05));
    expect(range.expected).not.toBeNull();
    expect(range.latest).toBeNull();
  });
});

describe('netWorthRangeByMonth', () => {
  it('spreads from today by 2 points of return either way', () => {
    const untouched = testInput({
      accounts: [
        {
          owner: 'S',
          type: 'tax-free',
          balance: 100000,
          monthlyContribution: 0,
        },
      ],
    });
    const range = netWorthRangeByMonth(untouched, model);
    expect(range[0]).toEqual({ low: 100000, high: 100000 });
    expect(range[12]!.low).toBeCloseTo(105000);
    expect(range[12]!.high).toBeCloseTo(109000);
  });
});

describe('monthsFiIsDelayedBy', () => {
  it('compares the plan with and without the event on the same returns', () => {
    const delay = monthsFiIsDelayedBy(saver, [downPayment], model)!;
    expect(delay.least).toBeGreaterThan(0);
    expect(delay.expected).toBeGreaterThanOrEqual(delay.least!);
    expect(delay.most).toBeGreaterThanOrEqual(delay.expected!);
  });
});
