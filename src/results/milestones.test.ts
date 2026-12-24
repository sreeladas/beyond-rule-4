import { describe, expect, it } from 'vitest';
import { parseMonth, type Month } from '../engine/month';
import { steadyReturn } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import type { EngineInput, TaxType } from '../engine/types';
import { coastDate, FIVE_YEARS } from './coast';
import { HORIZON_MONTHS } from './fi';
import { fiMonth } from './milestones';

const RETIREMENT = parseMonth('2050-01');

const plan = (overrides: Partial<EngineInput>, annualReturn = 0.07) => {
  const input = testInput({ months: HORIZON_MONTHS, ...overrides });
  const returns = steadyReturn('expected', annualReturn, input.months);
  const simulation = simulate(input, returns);
  return { input, returns, simulation };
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
        coast: '2044-07',
        'coast-5-years-later': '2036-09',
        'coast-5-years-earlier': '2048-08',
      },
    },
  ];

  it.each(cases)(
    '$name',
    ({ input, netWorth120, monthsLateFromOldTaxEstimate, dates }) => {
      const { input: planned, returns, simulation } = plan(input);
      const centRoundingDrift = 1;
      expect(Math.abs(simulation.rows[120]!.total - netWorth120)).toBeLessThan(
        centRoundingDrift,
      );

      const expectOldDate = (old: string, from: Month, to: Month) => {
        expect(parseMonth(old)).toBeGreaterThanOrEqual(from);
        expect(parseMonth(old)).toBeLessThanOrEqual(
          to + monthsLateFromOldTaxEstimate,
        );
      };
      const fi = fiMonth(simulation, planned)!;
      expectOldDate(dates.fi, fi, fi);

      const coastFor = (retirementMonth: Month) =>
        coastDate(simulation, planned, returns, retirementMonth).month;
      for (const [old, retirement] of [
        [dates.coast, RETIREMENT],
        [dates['coast-5-years-later'], RETIREMENT + FIVE_YEARS],
        [dates['coast-5-years-earlier'], RETIREMENT - FIVE_YEARS],
      ] as const) {
        const from = coastFor(retirement);
        if (parseMonth(old) > retirement) {
          expect(from).toBeNull();
          continue;
        }
        // The old app counted part-months to retirement, so its coast dates
        // fall between those for the whole months either side.
        expectOldDate(old, from!, coastFor(retirement - 1)!);
      }
    },
  );
});

it('needs more for FI once a planned spending change is counted', () => {
  const saver = single('tax-free', 1100000, 0, 40000, 0);
  const withSpendingChange = (annualAmount: number) => {
    const { input, simulation } = plan({
      ...saver,
      events: [
        { id: 'child', kind: 'spending', month: START + 24, annualAmount },
      ],
    });
    return fiMonth(simulation, input);
  };
  expect(withSpendingChange(4000)).toBe(START);
  expect(withSpendingChange(8000)).toBeGreaterThan(START);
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
