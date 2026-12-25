import { describe, expect, it } from 'vitest';
import { formatMonth, parseMonth } from './month';
import { steadyReturn } from './returns';
import { simulate } from './simulate';
import { START, testInput } from './testInput';
import type { Account, EngineEvent, EngineInput, TaxType } from './types';

const run = (overrides: Partial<EngineInput>, annualReturn = 0) => {
  const input = testInput(overrides);
  return simulate(input, steadyReturn('expected', annualReturn, input.months));
};

const account = (
  type: TaxType,
  balance: number,
  monthlyContribution = 0,
  owner = 'S',
): Account => ({ owner, type, balance, monthlyContribution });

const balance = (
  simulation: ReturnType<typeof run>,
  monthIndex: number,
  type: TaxType,
) =>
  simulation.rows[monthIndex]!.accounts.filter((a) => a.type === type).reduce(
    (sum, a) => sum + a.balance,
    0,
  );

describe('growth', () => {
  it('matches the exact formula with raises and inflation', () => {
    const { rows } = run(
      {
        months: 240,
        accounts: [account('tax-free', 0, 1000)],
        contributionGrowth: 0.03,
        inflation: 0.02,
      },
      0.05,
    );
    const g = 1.05 ** (1 / 12);
    const yearOfDollars = (1000 * g * 0.05) / (g - 1);
    const raise = 1.03 / 1.02;
    const exact = (yearOfDollars * (1.05 ** 20 - raise ** 20)) / (1.05 - raise);
    expect(rows[240]!.total).toBeCloseTo(exact, 2);
  });
});

describe('contribution room', () => {
  it('arrives each January', () => {
    const simulation = run({
      accounts: [account('tax-free', 0, 1000)],
      room: [
        { owner: 'S', type: 'tax-free', available: 0, addedPerYear: 1000 },
      ],
      startMonth: parseMonth('2026-10'),
      months: 16,
    });
    const steps = simulation.rows.flatMap((row, i) =>
      i > 0 &&
      balance(simulation, i, 'tax-free') >
        balance(simulation, i - 1, 'tax-free')
        ? [formatMonth(row.month)]
        : [],
    );
    expect(steps).toEqual(['2027-01', '2028-01']);
  });

  const taxDeferredAfter = (months: number, overrides: Partial<EngineInput>) =>
    balance(
      run({
        months,
        accounts: [account('tax-deferred', 0, 10000)],
        people: [{ id: 'S', monthlyTakeHome: 0, annualIncome: 100000 }],
        room: [{ owner: 'S', type: 'tax-deferred', available: 0 }],
        ...overrides,
      }),
      months,
      'tax-deferred',
    );

  it('is 18% of income for tax-deferred, up to the yearly cap', () => {
    expect(taxDeferredAfter(12, {})).toBeCloseTo(18000);
    expect(
      taxDeferredAfter(12, {
        room: [
          {
            owner: 'S',
            type: 'tax-deferred',
            available: 0,
            addedPerYear: 15000,
          },
        ],
      }),
    ).toBeCloseTo(15000);
  });

  it('rises as income grows with contributions', () => {
    expect(taxDeferredAfter(24, { contributionGrowth: 0.1 })).toBeCloseTo(
      18000 + 18000 * 1.1,
    );
  });
});

describe('one-time events', () => {
  const oneTime = (
    date: string,
    amount: number,
    into?: { owner: string; type: TaxType },
  ): EngineEvent => ({
    id: 'event',
    kind: 'one-time',
    month: parseMonth(date),
    amount,
    into,
  });

  it('dated the 1st land in that month', () => {
    const { rows } = run({
      accounts: [account('taxable', 1000)],
      events: [oneTime('2027-06-01', 500)],
    });
    const landed = rows.find((row) => row.total > 1000);
    expect(formatMonth(landed!.month)).toBe('2027-06');
  });

  it('take no tax from taxable and tax-free savings', () => {
    const { rows, warnings } = run({
      accounts: [
        account('taxable', 1000),
        account('tax-free', 1000),
        account('tax-deferred', 1000),
      ],
      events: [oneTime('2027-01-15', -1800)],
    });
    expect(rows[1]!.total).toBeCloseTo(1200);
    expect(warnings).toEqual([]);
  });

  it('warn, and pay tax, when they reach tax-deferred savings', () => {
    const { rows, warnings } = run({
      accounts: [account('taxable', 1000), account('tax-deferred', 5000)],
      events: [oneTime('2027-01-15', -1740)],
    });
    expect(rows[1]!.total).toBeCloseTo(4000);
    expect(warnings).toEqual([{ eventId: 'event', kind: 'uses-tax-deferred' }]);
  });

  it('refund a tax-deferred windfall into tax-free, within both rooms', () => {
    const simulation = run({
      months: 1,
      startMonth: parseMonth('2027-02'),
      room: [
        { owner: 'S', type: 'tax-deferred', available: 10000 },
        { owner: 'S', type: 'tax-free', available: 3000 },
      ],
      events: [
        oneTime('2027-03-01', 15000, { owner: 'S', type: 'tax-deferred' }),
      ],
    });
    expect(balance(simulation, 1, 'tax-deferred')).toBeCloseTo(10000);
    expect(balance(simulation, 1, 'tax-free')).toBeCloseTo(3000);
    expect(balance(simulation, 1, 'taxable')).toBeCloseTo(5000 + 1000);
  });
});

it('reports living costs that savings can’t cover', () => {
  const { rows } = run({
    accounts: [account('tax-free', 5000)],
    people: [{ id: 'S', monthlyTakeHome: 0 }],
    annualSpending: 48000,
    events: [{ id: 'S', kind: 'retirement', month: START, owner: 'S' }],
  });
  expect(rows.slice(1, 4).map((row) => row.unmetSpending)).toEqual([
    0, 3000, 4000,
  ]);
});
