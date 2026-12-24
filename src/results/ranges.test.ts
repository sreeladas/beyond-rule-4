import { describe, expect, it } from 'vitest';
import {
  lowHighReturns,
  steadyReturn,
  type ReturnModel,
} from '../engine/returns';
import { START, testInput } from '../engine/testInput';
import type { EngineEvent } from '../engine/types';
import { eventDelay, fiRange } from './ranges';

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

  it('accepts any return model', () => {
    const one: ReturnModel = {
      paths: (months) => [steadyReturn('expected', 0.07, months)],
    };
    const { earliest, expected, latest } = fiRange(saver, one);
    expect(earliest).toBe(expected);
    expect(latest).toBe(expected);
  });
});

describe('eventDelay', () => {
  it('compares the plan with and without the event on the same returns', () => {
    const delay = eventDelay(saver, [downPayment], model)!;
    expect(delay.least).toBeGreaterThan(0);
    expect(delay.expected).toBeGreaterThanOrEqual(delay.least!);
    expect(delay.most).toBeGreaterThanOrEqual(delay.expected!);
  });

  it('is negative when the event helps', () => {
    const windfall: EngineEvent = { ...downPayment, amount: 60000 };
    expect(eventDelay(saver, [windfall], model)!.most).toBeLessThan(0);
  });

  it('is zero for no events and null when FI is out of reach either way', () => {
    expect(eventDelay(saver, [], model)).toEqual({
      least: 0,
      expected: 0,
      most: 0,
    });
    expect(eventDelay(testInput(), [downPayment], model)).toBeNull();
  });
});
