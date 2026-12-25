import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPlan, savePlan } from './savedPlan';

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const oldEvent = (startDate: string, other: object) => ({
  name: 'Event',
  startDate,
  monthlyAdjustment: 0,
  fixedPayment: false,
  expenseAdjustment: 0,
  netWorthAdjustment: 0,
  state: 'enabled',
  ...other,
});

const storeOldEvents = (events: object[]) =>
  stored.set('ff-contribution-adjustments', JSON.stringify(events));

describe('saved plan', () => {
  it('carries over old settings and keeps them after saving', () => {
    stored.set('ff-safe-withdrawal-rate', '3.5');
    stored.set('ff-expect-annual-growth-rate', '6');
    stored.set('ff-inflation-rate', '0');
    stored.set('ff-currency', 'USD');
    stored.set('ff-selected-budget', 'b1');
    stored.set('ff-quick-months', 'allTrim');
    stored.set('ff-include-hidden-ynab-categories', 'true');
    stored.set('onboardingComplete', 'true');
    stored.set('ff-birthdate', '{"year":1990,"month":6,"day":15}');
    stored.set('ff-retirement-age', '55');
    storeOldEvents([
      oldEvent('2030-01-01', {
        name: 'House',
        endDate: '2055-01-01',
        monthlyAdjustment: -900,
        fixedPayment: true,
        expenseAdjustment: 2400,
        netWorthAdjustment: -80000,
        state: 'compare',
      }),
    ]);

    savePlan(loadPlan());

    expect(loadPlan()).toEqual({
      version: 1,
      settings: {
        withdrawalRatePercent: 3.5,
        annualReturnPercent: 6,
        inflationPercent: 0,
        contributionGrowthPercent: 0,
        spendingBufferPercent: 0,
        currency: 'USD',
        budgetId: 'b1',
        monthsToAverage: 'all-complete',
        includeHiddenCategories: true,
      },
      people: [
        { name: '', birthdate: '1990-06-15', retirementDate: '2045-06-01' },
      ],
      planChanges: [
        {
          id: 'imported-1',
          name: 'House',
          startDate: '2030-01-01',
          endDate: '2055-01-01',
          monthlySavingChange: -900,
          fixedPayment: true,
          annualSpendingChange: 2400,
          oneTimeAmount: -80000,
          state: 'compare',
        },
      ],
      tourSeen: true,
    });
  });

  it('moves old retirements to people and keeps their other effects as plan changes', () => {
    stored.set('ff-birthdate', '{"year":1990,"month":6,"day":15}');
    storeOldEvents([
      oldEvent('2035-01-01', { retiringOwner: 'S' }),
      oldEvent('2042-01-01', { retiringOwner: 'J', monthlyAdjustment: 500 }),
    ]);

    const { people, planChanges } = loadPlan();

    expect(people).toEqual([
      { name: 'S', retirementDate: '2035-01-01' },
      { name: 'J', retirementDate: '2042-01-01' },
    ]);
    expect(planChanges).toMatchObject([{ monthlySavingChange: 500 }]);
  });

  it('skips an old adjustment it cannot read and keeps the rest', () => {
    storeOldEvents([
      oldEvent('soon', { monthlyAdjustment: 100 }),
      oldEvent('2030-01-01', { monthlyAdjustment: 200 }),
    ]);

    expect(loadPlan().planChanges).toMatchObject([
      { monthlySavingChange: 200 },
    ]);
  });

  it('keeps a plan saved before the spending buffer existed', () => {
    const plan = loadPlan();
    const older = {
      ...plan.settings,
      withdrawalRatePercent: 3.5,
      spendingBufferPercent: undefined,
    };
    stored.set('ff-plan', JSON.stringify({ ...plan, settings: older }));

    expect(loadPlan().settings).toEqual({ ...older, spendingBufferPercent: 0 });
  });

  it.each(['{', '{"version":1}'])('starts fresh when "%s" is saved', (text) => {
    const fresh = loadPlan();
    stored.set('ff-plan', text);

    expect(loadPlan()).toEqual(fresh);
  });
});
