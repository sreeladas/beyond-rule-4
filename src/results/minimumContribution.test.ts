import { expect, it } from 'vitest';
import { parseMonth } from '../engine/month';
import { steadyReturn } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import type { EngineInput } from '../engine/types';
import { withTotal } from './accountTotals';
import { HORIZON_MONTHS } from './fi';
import { fiMonth } from './milestones';
import {
  contributionToRetire,
  minimumContribution,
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

const reachesInTime = (input: EngineInput, contribution: number) => {
  const tried = {
    ...withTotal(input, 'monthlyContribution', contribution),
    months: HORIZON_MONTHS,
  };
  const month = fiMonth(simulate(tried, returns), tried);
  return month !== null && month <= goals.retirementMonth;
};

it('agrees with the old app for a simple plan', () => {
  // The Angular app (f7c404e) gave this for December, but aimed a month early.
  const november = { retirementMonth: parseMonth('2046-11') };
  expect(minimumContribution(saver, november, returns)).toBe(1442);
});

it('is just enough despite room limits and later withdrawals', () => {
  const found = minimumContribution(
    withRoomAndEvents,
    goals,
    returns,
  ) as number;
  expect(reachesInTime(withRoomAndEvents, found)).toBe(true);
  expect(reachesInTime(withRoomAndEvents, found - 1)).toBe(false);
});

it('moves retirements when the goal is to retire at another time', () => {
  const retiringIn = (month: number): EngineInput => ({
    ...saver,
    people: [{ id: 'S' }],
    events: [{ id: 'S', kind: 'retirement', month, owner: 'S' }],
  });
  const planned = goals.retirementMonth;
  const later = planned + 60;
  const { needed } = contributionToRetire(
    retiringIn(planned),
    returns,
    planned,
    later,
  );
  expect(needed).toBe(
    minimumContribution(retiringIn(later), { retirementMonth: later }, returns),
  );
});

it('tells a date that has passed from one that saving cannot reach', () => {
  const by = (retirementMonth: number) =>
    minimumContribution(saver, { retirementMonth }, returns);
  expect(by(START)).toBe('date-passed');
  expect(by(START + 1)).toBe('out-of-reach');
});

it('copes with a retirement beyond the end of the forecast', () => {
  expect(
    minimumContribution(
      saver,
      { retirementMonth: START + HORIZON_MONTHS + 1 },
      returns,
    ),
  ).toBe(0);
});
