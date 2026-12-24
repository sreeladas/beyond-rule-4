import { describe, expect, it } from 'vitest';
import { parseMonth } from '../engine/month';
import { DEFAULT_TAX_RATES } from '../engine/tax';
import type { PlanChange, SavedPlan } from '../storage/savedPlan';
import { loadSampleData, type Snapshot } from '../ynab/load';
import { parseNote } from '../ynab/notes';
import { assemblePlan } from './assemblePlan';

const TODAY = '2026-12-24';

const account = (name: string, savingsBalance: number, note = '') => ({
  id: name,
  name,
  savingsBalance,
  settings: parseNote(note),
});

const snapshotWith = (overrides: Partial<Snapshot>): Snapshot => ({
  budgetId: 'b1',
  budgetName: 'Home',
  accounts: [],
  categoryGroups: [],
  monthsNewestFirst: [],
  ...overrides,
});

const savedPlanWith = (overrides: Partial<SavedPlan>): SavedPlan => ({
  version: 1,
  settings: {
    withdrawalRatePercent: 4,
    annualReturnPercent: 7,
    inflationPercent: 2.5,
    contributionGrowthPercent: 0,
    spendingBufferPercent: 0,
    monthsToAverage: 'current',
    includeHiddenCategories: false,
  },
  people: [],
  planChanges: [],
  tourSeen: false,
  ...overrides,
});

const planChange = (
  id: string,
  startDate: string,
  overrides: Partial<PlanChange>,
): PlanChange => ({
  id,
  name: id,
  startDate,
  monthlySavingChange: 0,
  fixedPayment: false,
  annualSpendingChange: 0,
  oneTimeAmount: 0,
  state: 'on',
  ...overrides,
});

describe('assembling a plan', () => {
  it('turns the sample data into a forecast input', () => {
    expect(assemblePlan(loadSampleData(), savedPlanWith({}), TODAY)).toEqual({
      input: {
        startMonth: parseMonth('2026-12'),
        people: [],
        accounts: [
          {
            owner: 'household',
            type: 'taxable',
            balance: 15000,
            monthlyContribution: 0,
          },
          {
            owner: 'household',
            type: 'taxable',
            balance: 0,
            monthlyContribution: 400,
          },
          {
            owner: 'household',
            type: 'tax-free',
            balance: 2000,
            monthlyContribution: 0,
          },
        ],
        room: [],
        annualSpending: 30420,
        contributionGrowth: 0,
        inflation: 0.025,
        withdrawalRate: 0.04,
        spendingBuffer: 0,
        tax: DEFAULT_TAX_RATES,
        events: [],
      },
      eventsToCompare: [],
      annualReturn: 0.07,
      leanAnnualSpending: 27060,
      fiSpendingByCategory: [
        ['Housing', 'Rent', 1400],
        ['Immediate Obligations', 'Groceries', 380],
        ['Immediate Obligations', 'Electric', 75],
        ['Immediate Obligations', 'Internet', 60],
        ['Immediate Obligations', 'Phone', 50],
        ['Transportation', 'Transportation', 130],
        ['Transportation', 'Auto Insurance', 120],
        ['True Expenses', 'Medical', 40],
        ['Quality of Life Goals', 'Dining Out', 130],
        ['Just for Fun', 'Fun Money', 150],
      ].map(([group, name, monthlyAmount]) => ({
        id: `${group}/${name}`,
        name,
        monthlyAmount,
      })),
      categoryOverrides: { largestShortfallFirst: [] },
      peopleMissingBirthdates: [],
    });
  });

  it('gives accounts to the person they are named after and shares the rest', () => {
    const { input } = assemblePlan(
      snapshotWith({
        accounts: [
          account('S RRSP', 10000, 'ff rrsp ff +m 1500 ff income 100000'),
          account('S Chequing', 0, 'ff takehome 6000'),
          account('J Savings', 3000),
          account('Joint TFSA', 5000, 'ff tfsa ff +m 200'),
        ],
      }),
      savedPlanWith({ people: [{ name: 'S' }, { name: 'J' }] }),
      TODAY,
    );

    expect(input.people).toEqual([
      { id: 'S', monthlyTakeHome: 6000, annualIncome: 100000 },
      { id: 'J' },
    ]);
    expect(input.accounts).toEqual([
      {
        owner: 'S',
        type: 'tax-deferred',
        balance: 10000,
        monthlyContribution: 0,
      },
      {
        owner: 'S',
        type: 'tax-deferred',
        balance: 0,
        monthlyContribution: 1500,
      },
      { owner: 'J', type: 'taxable', balance: 3000, monthlyContribution: 0 },
      {
        owner: 'household',
        type: 'tax-free',
        balance: 5000,
        monthlyContribution: 0,
      },
      {
        owner: 'household',
        type: 'taxable',
        balance: 0,
        monthlyContribution: 200,
      },
    ]);
  });

  it('leaves no room for people without room notes once anyone has one', () => {
    const { input } = assemblePlan(
      snapshotWith({
        accounts: [
          account('S TFSA', 0, 'ff tfsa ff limit 30,000 ff growth 7000'),
          account('S TFSA 2', 0, 'ff tfsa ff limit 10000'),
          account('J RRSP', 0, 'ff rrsp ff +m 500'),
          account('Joint TFSA', 0, 'ff tfsa ff limit 90000'),
        ],
      }),
      savedPlanWith({ people: [{ name: 'S' }, { name: 'J' }] }),
      TODAY,
    );

    expect(input.room).toEqual([
      { owner: 'S', type: 'tax-free', available: 30000, addedPerYear: 7000 },
      { owner: 'S', type: 'tax-deferred', available: 0 },
      { owner: 'J', type: 'tax-free', available: 0 },
      { owner: 'J', type: 'tax-deferred', available: 0 },
    ]);
  });

  it('does not limit contributions when nobody has a room note', () => {
    const { input } = assemblePlan(
      snapshotWith({ accounts: [account('S TFSA', 0, 'ff tfsa ff +m 500')] }),
      savedPlanWith({ people: [{ name: 'S' }] }),
      TODAY,
    );

    expect(input.room).toEqual([]);
  });

  const overridesOf = (
    noted: { id: string; note: number; average: number; hidden?: boolean }[],
  ) =>
    assemblePlan(
      snapshotWith({
        categoryGroups: [
          {
            id: 'bills',
            name: 'Bills',
            hidden: false,
            deleted: false,
            categories: noted.map(({ id, note, hidden = false }) => ({
              id,
              name: id,
              note: `ff fi ${note}`,
              hidden,
            })),
          },
        ],
        monthsNewestFirst: [
          {
            month: '2026-12-01',
            categories: noted.map(({ id, average }) => ({
              id,
              activity: -average * 1000,
            })),
          },
        ],
      }),
      savedPlanWith({}),
      TODAY,
    ).categoryOverrides;

  it('lists visible overrides over $50 from the average, largest shortfall first', () => {
    expect(
      overridesOf([
        { id: 'Trips', note: 100, average: 400 },
        { id: 'Phone', note: 95, average: 45 },
        { id: 'Car', note: 300, average: 200 },
        { id: 'Old', note: 900, average: 0, hidden: true },
        { id: 'Roof', note: 500, average: 0 },
      ]),
    ).toEqual({
      largestShortfallFirst: [
        { id: 'Trips', name: 'Trips', monthlyAmount: 100, averageSpent: 400 },
        { id: 'Car', name: 'Car', monthlyAmount: 300, averageSpent: 200 },
        { id: 'Roof', name: 'Roof', monthlyAmount: 500, averageSpent: 0 },
      ],
    });
  });

  it('combines small overrides once their total shortfall is over $50', () => {
    expect(
      overridesOf([
        { id: 'Phone', note: 40, average: 80 },
        { id: 'Gifts', note: 40, average: 70 },
        { id: 'Gym', note: 30, average: 20 },
      ]),
    ).toEqual({
      largestShortfallFirst: [],
      miscellaneous: { count: 3, monthlyAmount: 110, averageSpent: 170 },
    });
  });

  it('splits upcoming plan changes and keeps past retirements', () => {
    const { input, eventsToCompare } = assemblePlan(
      snapshotWith({}),
      savedPlanWith({
        people: [{ name: 'S', retirementDate: '2025-01-01' }, { name: 'J' }],
        planChanges: [
          planChange('house', '2030-01-01', {
            endDate: '2055-01-01',
            monthlySavingChange: -900,
            fixedPayment: true,
            annualSpendingChange: 2400,
            oneTimeAmount: -80000,
          }),
          planChange('car', '2028-06-15', {
            oneTimeAmount: -20000,
            state: 'compare',
          }),
          planChange('off', '2030-01-01', { oneTimeAmount: 1, state: 'off' }),
          planChange('past', '2026-12-23', { monthlySavingChange: -500 }),
        ],
      }),
      TODAY,
    );

    const purchase = parseMonth('2030-01');
    expect(input.events).toEqual([
      {
        id: 'retirement-S',
        kind: 'retirement',
        month: parseMonth('2025-01'),
        owner: 'S',
      },
      {
        id: 'house',
        kind: 'monthly',
        month: purchase,
        endsBefore: parseMonth('2055-01'),
        amount: -900,
        fixedPayment: true,
      },
      { id: 'house', kind: 'spending', month: purchase, annualAmount: 2400 },
      { id: 'house', kind: 'one-time', month: purchase, amount: -80000 },
    ]);
    expect(eventsToCompare).toEqual([
      {
        id: 'car',
        kind: 'one-time',
        month: parseMonth('2028-06'),
        amount: -20000,
      },
    ]);
  });

  it('counts only the monthly amount of a change in progress, until it ends', () => {
    const inProgress = (id: string, endDate?: string) =>
      planChange(id, '2026-10-01', {
        endDate,
        monthlySavingChange: -500,
        annualSpendingChange: 1200,
        oneTimeAmount: -3000,
      });
    const { input } = assemblePlan(
      snapshotWith({}),
      savedPlanWith({
        planChanges: [
          inProgress('until August', '2027-08-01'),
          inProgress('ended', '2026-12-01'),
          inProgress('open-ended'),
        ],
      }),
      TODAY,
    );

    expect(input.events).toEqual([
      {
        id: 'until August',
        kind: 'monthly',
        month: parseMonth('2026-10'),
        endsBefore: parseMonth('2027-08'),
        amount: -500,
        fixedPayment: false,
      },
    ]);
  });

  it.each([
    {
      rule: 'the latest retirement date',
      people: [
        { name: 'S', birthdate: '1990-06-15', retirementDate: '2035-01-01' },
        { name: 'J', retirementDate: '2042-01-01' },
      ],
      expected: {
        retirementMonth: parseMonth('2042-01'),
        peopleMissingBirthdates: [],
      },
    },
    {
      rule: 'when the youngest turns 60 if nobody has a retirement date',
      people: [
        { name: 'S', birthdate: '1990-06-15' },
        { name: 'J', birthdate: '1992-03-01' },
      ],
      expected: {
        retirementMonth: parseMonth('2052-03'),
        peopleMissingBirthdates: [],
      },
    },
    {
      rule: 'nothing while a birthdate is missing',
      people: [{ name: 'S', birthdate: '1990-06-15' }, { name: 'J' }],
      expected: { peopleMissingBirthdates: ['J'] },
    },
  ])('counts Coast down to $rule', ({ people, expected }) => {
    const { retirementMonth, peopleMissingBirthdates } = assemblePlan(
      snapshotWith({}),
      savedPlanWith({ people }),
      TODAY,
    );

    expect({ retirementMonth, peopleMissingBirthdates }).toEqual(expected);
  });
});
