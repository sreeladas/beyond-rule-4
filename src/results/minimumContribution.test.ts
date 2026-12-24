import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseMonth } from '../engine/month';
import { steadyReturn } from '../engine/returns';
import * as engine from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import type { EngineInput } from '../engine/types';
import { HORIZON_MONTHS } from './fi';
import { fiMonth } from './milestones';
import {
  minimumContribution,
  withMonthlyContribution,
} from './minimumContribution';

const returns = steadyReturn('expected', 0.07, HORIZON_MONTHS);
const goals = { retirementMonth: parseMonth('2046-12') };

const saver = testInput({
  inflation: 0.025,
  accounts: [
    {
      owner: 'S',
      type: 'tax-free',
      balance: 100000,
      monthlyContribution: 2000,
    },
  ],
});

const withRoomAndEvents: EngineInput = {
  ...saver,
  accounts: [
    { owner: 'S', type: 'tax-free', balance: 40000, monthlyContribution: 900 },
    {
      owner: 'S',
      type: 'tax-deferred',
      balance: 60000,
      monthlyContribution: 1100,
    },
  ],
  room: [
    { owner: 'S', type: 'tax-free', available: 10000, addedPerYear: 7000 },
    { owner: 'S', type: 'tax-deferred', available: 5000, addedPerYear: 9000 },
  ],
  events: [
    { id: 'house', kind: 'one-time', month: START + 60, amount: -80000 },
    { id: 'reno', kind: 'one-time', month: START + 250, amount: -50000 },
  ],
};

afterEach(() => vi.restoreAllMocks());

const reachesInTime = (input: EngineInput, contribution: number) => {
  const tried = {
    ...withMonthlyContribution(input, contribution),
    months: HORIZON_MONTHS,
  };
  const month = fiMonth(engine.simulate(tried, returns), tried);
  return month !== null && month <= goals.retirementMonth;
};

it('agrees with the old app for a simple plan', () => {
  // The Angular app at f7c404e gave $1,442 for December 2046, because it compared
  // a time of day with midnight on the deadline and so aimed for November.
  const november = { retirementMonth: parseMonth('2046-11') };
  expect(minimumContribution(saver, november, returns)).toBe(1442);
});

describe.each([
  ['a simple plan', saver],
  ['a plan with room limits and later withdrawals', withRoomAndEvents],
])('for %s', (_, input) => {
  it('is enough, and a dollar less is not', () => {
    const found = minimumContribution(input, goals, returns)!;
    expect(reachesInTime(input, found)).toBe(true);
    expect(reachesInTime(input, found - 1)).toBe(false);
  });

  it('takes at most 12 simulations', () => {
    const simulate = vi.spyOn(engine, 'simulate');
    minimumContribution(input, goals, returns);
    expect(simulate.mock.calls.length).toBeLessThanOrEqual(12);
  });
});

it('is 0 when already on course, and null when nothing would be enough', () => {
  const rich = testInput({
    accounts: [
      { owner: 'S', type: 'tax-free', balance: 2e6, monthlyContribution: 0 },
    ],
  });
  expect(minimumContribution(rich, goals, returns)).toBe(0);
  expect(
    minimumContribution(saver, { retirementMonth: START + 3 }, returns),
  ).toBeNull();
  expect(
    minimumContribution(saver, { retirementMonth: START }, returns),
  ).toBeNull();
});
