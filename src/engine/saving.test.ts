import { describe, expect, it } from 'vitest';
import { planSaving, type SavingPlan } from './saving';
import { START, testInput } from './testInput';
import { HOUSEHOLD, type EngineEvent, type EngineInput } from './types';

const couple: Partial<EngineInput> = {
  annualSpending: 60000,
  people: [
    { id: 'A', monthlyTakeHome: 6000 },
    { id: 'B', monthlyTakeHome: 7000 },
  ],
  accounts: [
    { owner: 'A', type: 'tax-free', balance: 0, monthlyContribution: 2000 },
    { owner: 'B', type: 'tax-free', balance: 0, monthlyContribution: 1500 },
    { owner: 'B', type: 'tax-deferred', balance: 0, monthlyContribution: 500 },
  ],
};

const retires = (owner: string): EngineEvent => ({
  id: `${owner} retires`,
  kind: 'retirement',
  month: START,
  owner,
});

const monthly = (amount: number, extra = {}): EngineEvent => ({
  id: 'monthly',
  kind: 'monthly',
  month: START,
  amount,
  fixedPayment: false,
  ...extra,
});

const plan = (overrides: Partial<EngineInput>, monthIndex = 1, years = 0) =>
  planSaving(testInput({ ...couple, ...overrides }), START + monthIndex, years);

const byAccount = ({ deposits }: SavingPlan) => {
  const totals: Record<string, number> = {};
  for (const { owner, type, amount } of deposits) {
    totals[`${owner} ${type}`] = (totals[`${owner} ${type}`] ?? 0) + amount;
  }
  return totals;
};

describe('contributions', () => {
  it('stay flat in dollars, so inflation shrinks them', () => {
    expect(
      byAccount(plan({ inflation: 0.025 }, 13, 1))['A tax-free'],
    ).toBeCloseTo(2000 / 1.025);
  });

  it('keep their value when growth matches inflation', () => {
    expect(
      byAccount(plan({ inflation: 0.025, contributionGrowth: 0.025 }, 13, 1))[
        'A tax-free'
      ],
    ).toBeCloseTo(2000);
  });
});

describe('after one partner retires', () => {
  it('saves what take-home leaves after all spending, plus tax-deferred', () => {
    const result = plan({ events: [retires('A')] });
    expect(byAccount(result)).toEqual({
      'B tax-deferred': 500,
      'B tax-free': 2000,
    });
    expect(result.takeHomeSum).toEqual({
      takeHome: 7000,
      spending: 5000,
      taxDeferred: 500,
    });
  });

  it('adds a monthly adjustment on top', () => {
    expect(byAccount(plan({ events: [retires('A'), monthly(-1500)] }))).toEqual(
      {
        'B tax-deferred': 500,
        'B tax-free': 500,
      },
    );
  });

  it('gives up tax-deferred contributions first when pay falls short', () => {
    const result = plan({ events: [retires('A')], annualSpending: 7240 * 12 });
    expect(byAccount(result)).toEqual({
      'B tax-deferred': expect.closeTo(100),
    });
    expect(result.shortfall).toBeCloseTo(0);
  });

  it('leaves the rest of a larger gap to savings', () => {
    const result = plan({ events: [retires('A')], annualSpending: 8000 * 12 });
    expect(result.shortfall).toBeCloseTo(1000 - 500 * 0.6);
  });

  it('keeps a partner with no take-home note saving as before', () => {
    const people = [
      { id: 'A', monthlyTakeHome: 0 },
      { id: 'B', monthlyTakeHome: 0 },
    ];
    expect(byAccount(plan({ people, events: [retires('A')] }))).toEqual({
      'B tax-free': 1500,
      'B tax-deferred': 500,
    });
  });

  it('changes spending only once a spending event has started', () => {
    const events: EngineEvent[] = [
      retires('A'),
      { id: 'less', kind: 'spending', month: START + 5, annualAmount: -12000 },
    ];
    expect(plan({ events }, 4).takeHomeSum?.spending).toBe(5000);
    expect(plan({ events }, 5).takeHomeSum?.spending).toBe(4000);
  });
});

it('draws all spending from savings once everyone has retired', () => {
  expect(plan({ events: [retires('A'), retires('B')] })).toEqual({
    deposits: [],
    shortfall: 5000,
  });
});

describe('monthly adjustments', () => {
  it('offset a shortfall before anything is withdrawn', () => {
    const events = [retires('A'), retires('B'), monthly(6000)];
    expect(plan({ events })).toMatchObject({
      deposits: [{ owner: HOUSEHOLD, type: 'tax-free', amount: 1000 }],
      shortfall: 0,
    });
  });

  it('cut taxable, then tax-free, then tax-deferred saving', () => {
    const accounts = (['tax-deferred', 'tax-free', 'taxable'] as const).map(
      (type) => ({ owner: 'A', type, balance: 0, monthlyContribution: 1000 }),
    );
    expect(byAccount(plan({ accounts, events: [monthly(-1500)] }))).toEqual({
      'A taxable': 0,
      'A tax-free': 500,
      'A tax-deferred': 1000,
    });
    expect(plan({ accounts, events: [monthly(-3500)] }).shortfall).toBe(500);
  });

  it('run from their first month until their end month', () => {
    const events = [monthly(100, { month: START + 2, until: START + 4 })];
    const extra = [1, 2, 3, 4].map(
      (index) => byAccount(plan({ events }, index))['household tax-free'] ?? 0,
    );
    expect(extra).toEqual([0, 100, 100, 0]);
  });

  it('hold their value unless they are a fixed payment', () => {
    const extra = (fixedPayment: boolean) =>
      byAccount(
        plan(
          { inflation: 0.1, events: [monthly(1210, { fixedPayment })] },
          25,
          2,
        ),
      )['household tax-free'];
    expect(extra(false)).toBeCloseTo(1210);
    expect(extra(true)).toBeCloseTo(1000);
  });
});
