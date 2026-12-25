import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import { coastDates } from './coast';
import { HORIZON_MONTHS } from './fi';
import { progressToGoals } from './goals';
import { fiMonth } from './milestones';

const progressWith = (balance: number, monthlyContribution: number) => {
  const input = testInput({
    months: HORIZON_MONTHS,
    accounts: [
      { owner: 'S', type: 'tax-free', balance, monthlyContribution },
    ],
    annualSpending: 40000,
  });
  const returns = steadyReturn('expected', 0.07, HORIZON_MONTHS);
  const simulation = simulate(input, returns);
  return progressToGoals(
    input,
    returns,
    simulation.rows[0]!,
    fiMonth(simulation, input),
    coastDates(input, returns, START + 120),
  );
};

it('measures savings today against what each goal needs today', () => {
  const { goals, netWorthShareOfFi } = progressWith(400000, 0);

  expect(netWorthShareOfFi).toBeCloseTo(0.4);
  expect(
    goals.map(({ id, neededToday, shareReached }) => [
      id,
      Math.round(neededToday),
      Number(shareReached.toFixed(2)),
    ]),
  ).toEqual([
    ['coast-five-years-later', Math.round(1e6 / 1.07 ** 15), 1],
    ['coast', Math.round(1e6 / 1.07 ** 10), 0.79],
    ['coast-five-years-earlier', Math.round(1e6 / 1.07 ** 5), 0.56],
    ['fi', 1e6, 0.4],
  ]);
});

it('says which goals are reached in time for retirement', () => {
  const onTrack = progressWith(400000, 1500).goals.map((g) => [
    g.id,
    g.isOnTrack,
  ]);
  expect(onTrack).toEqual([
    ['coast-five-years-later', true],
    ['coast', true],
    ['coast-five-years-earlier', false],
    ['fi', true],
  ]);
});
