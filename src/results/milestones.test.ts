import { describe, expect, it } from 'vitest';
import { parseMonth, type Month } from '../engine/month';
import { steadyReturn } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import type { EngineInput, TaxType } from '../engine/types';
import { HORIZON_MONTHS, type Goals } from './fi';
import {
  fiMonth,
  balancesNeededToday,
  milestones,
  type MilestoneId,
} from './milestones';

const goals: Goals = { retirementMonth: parseMonth('2050-01') };

const plan = (overrides: Partial<EngineInput>, annualReturn = 0.07) => {
  const input = testInput({ months: HORIZON_MONTHS, ...overrides });
  const returns = steadyReturn('expected', annualReturn, input.months);
  const simulation = simulate(input, returns);
  return { input, returns, simulation };
};

const monthsOf = (overrides: Partial<EngineInput>, by: Goals = goals) => {
  const { input, returns, simulation } = plan(overrides);
  return Object.fromEntries(
    milestones(simulation, input, by, returns).map((m) => [m.id, m.month]),
  ) as Record<MilestoneId, Month | null>;
};

const single = (
  type: TaxType,
  balance: number,
  monthlyContribution: number,
  annualSpending: number,
  contributionGrowth: number,
): Partial<EngineInput> => ({
  accounts: [{ owner: 'S', type, balance, monthlyContribution }],
  annualSpending,
  contributionGrowth,
  inflation: 0.025,
});

describe('agrees with the Angular app at f7c404e for simple plans', () => {
  const cases = [
    {
      name: 'tax-free only',
      input: single('tax-free', 100000, 2000, 40000, 0),
      netWorth120: 509575.14,
      monthsLateFromOldTaxEstimate: 0,
      dates: {
        fi: '2044-04',
        'lean-fi': '2040-03',
        coast: '2032-11',
        'coast-5-years-later': '2029-04',
        'coast-5-years-earlier': '2041-08',
      },
    },
    {
      name: 'tax-deferred only',
      input: single('tax-deferred', 150000, 2500, 50000, 0.025),
      netWorth120: 725119.84,
      monthsLateFromOldTaxEstimate: 1,
      dates: {
        fi: '2045-12',
        'lean-fi': '2041-11',
        coast: '2036-04',
        'coast-5-years-later': '2030-12',
        'coast-5-years-earlier': '2045-12',
      },
    },
    {
      name: 'taxable only',
      input: single('taxable', 20000, 1500, 36000, 0.03),
      netWorth120: 302399.11,
      monthsLateFromOldTaxEstimate: 1,
      dates: {
        fi: '2048-08',
        'lean-fi': '2044-09',
        coast: '2044-07',
        'coast-5-years-later': '2036-09',
        'coast-5-years-earlier': '2048-08',
      },
    },
  ];

  it.each(cases)(
    '$name',
    ({ input, netWorth120, monthsLateFromOldTaxEstimate, dates }) => {
      const { simulation } = plan(input);
      const centRoundingDrift = 1;
      expect(Math.abs(simulation.rows[120]!.total - netWorth120)).toBeLessThan(
        centRoundingDrift,
      );

      // The old app counted part-months to retirement, so its coast dates fall
      // between those for the whole months either side.
      const from = monthsOf(input);
      const to = monthsOf(input, {
        retirementMonth: goals.retirementMonth - 1,
      });
      for (const [id, date] of Object.entries(dates) as [
        MilestoneId,
        string,
      ][]) {
        expect(parseMonth(date), id).toBeGreaterThanOrEqual(from[id]!);
        expect(parseMonth(date), id).toBeLessThanOrEqual(
          to[id]! + monthsLateFromOldTaxEstimate,
        );
      }
    },
  );
});

describe('a goal must stay reached', () => {
  const rich = single('tax-free', 1100000, 0, 40000, 0);

  it('so a later down payment undoes it', () => {
    const { input, simulation } = plan({
      ...rich,
      events: [
        { id: 'house', kind: 'one-time', month: START + 24, amount: -500000 },
      ],
    });
    expect(fiMonth(simulation, input)).toBeGreaterThan(START + 24);
  });

  it('but spending savings in retirement does not undo it', () => {
    const { input, simulation } = plan(
      {
        ...rich,
        people: [{ id: 'S', monthlyTakeHome: 0 }],
        events: [
          { id: 'S', kind: 'retirement', month: START + 12, owner: 'S' },
        ],
      },
      0.03,
    );
    expect(simulation.rows[240]!.afterTax).toBeLessThan(1000000);
    expect(fiMonth(simulation, input)).toBe(START);
  });
});

it('gives today’s FI, Lean FI and Coast numbers before tax', () => {
  const { input, returns, simulation } = plan(
    single('tax-deferred', 1000, 0, 37000, 0),
  );
  const numbers = balancesNeededToday(
    simulation,
    input,
    { retirementMonth: START + 120, leanAnnualSpending: 18500 },
    returns,
  );
  expect(numbers.fi).toBeCloseTo(1250000);
  expect(numbers.leanFi).toBeCloseTo(625000);
  expect(numbers.coast).toBeCloseTo(1250000 / 1.07 ** 10);
});
