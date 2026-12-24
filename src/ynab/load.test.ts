import { afterEach, describe, expect, it, vi } from 'vitest';
import { categorySpending } from './categories';
import {
  chooseMonths,
  loadBudget,
  loadSampleData,
  type MonthChoice,
} from './load';

const respondWith = (plan: object) =>
  vi.stubGlobal('fetch', async () => Response.json({ data: { plan } }));

const account = (name: string, type: string, note?: string, other = {}) => ({
  id: name,
  name,
  type,
  note,
  balance: 1234560,
  closed: false,
  deleted: false,
  ...other,
});

const category = (id: string, group: string, dollars: number, other = {}) => ({
  id,
  name: id,
  category_group_id: group,
  activity: -dollars * 1000,
  hidden: false,
  deleted: false,
  ...other,
});

describe('loading a budget', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('counts only open asset accounts as savings but reads every open account note', async () => {
    respondWith({
      id: 'b1',
      name: 'Home',
      currency_format: { iso_code: 'CAD' },
      accounts: [
        account('S RRSP', 'otherAsset', 'ff rrsp ff +m 1,500 ff limit'),
        account('S Chequing', 'checking', 'ff takehome 6000'),
        account('Old TFSA', 'otherAsset', 'ff tfsa', { closed: true }),
        account('Gone', 'otherAsset', undefined, { deleted: true }),
      ],
    });

    expect(await loadBudget('token', 'b1')).toMatchObject({
      budgetId: 'b1',
      budgetName: 'Home',
      currency: 'CAD',
      accounts: [
        {
          name: 'S RRSP',
          savingsBalance: 1234.56,
          settings: { taxType: 'tax-deferred', monthlyContribution: 1500 },
        },
        {
          name: 'S Chequing',
          savingsBalance: 0,
          settings: { monthlyTakeHome: 6000 },
        },
      ],
    });
  });

  it('counts the balance in an asset account’s note instead of its own', async () => {
    respondWith({
      id: 'b1',
      name: 'Home',
      accounts: [
        account('House', 'otherAsset', 'FF + 0'),
        account('Shared fund', 'otherAsset', 'ff c 500'),
      ],
    });

    const { accounts } = await loadBudget('token', 'b1');
    expect(accounts.map((a) => a.savingsBalance)).toEqual([0, 500]);
  });

  it('turns categories and months into spending', async () => {
    const group = { id: 'g1', name: 'Bills', hidden: false, deleted: false };
    respondWith({
      id: 'b1',
      name: 'Home',
      category_groups: [group],
      categories: [
        category('Rent', 'g1', 0, { note: 'ff lean 1000' }),
        category('Gone', 'g1', 0, { deleted: true }),
      ],
      months: [
        { month: '2026-10-01', categories: [category('Rent', 'g1', 1300)] },
        { month: '2026-12-01', categories: [category('Rent', 'g1', 700)] },
        { month: '2026-11-01', categories: [category('Rent', 'g1', 1500)] },
      ],
    });

    const { categoryGroups, monthsNewestFirst } = await loadBudget('t', 'b1');
    const months = chooseMonths(
      monthsNewestFirst,
      'year-to-date',
      '2026-11-30',
    );

    expect(categorySpending(categoryGroups, months, false)).toMatchObject([
      {
        name: 'Bills',
        categories: [{ name: 'Rent', fiSpending: 1400, leanFiSpending: 1000 }],
      },
    ]);
  });

  it('gives the sample data savings, a contribution and spending', () => {
    const { accounts, categoryGroups, monthsNewestFirst } = loadSampleData();
    const months = chooseMonths(monthsNewestFirst, 'current', '2026-12-24');
    const monthlyFiSpending = categorySpending(categoryGroups, months, false)
      .flatMap((g) => g.categories)
      .reduce((sum, c) => sum + c.fiSpending, 0);

    expect(accounts.map((a) => a.savingsBalance)).toEqual([15000, 2000, 0, 0]);
    expect(accounts[0]?.settings.monthlyContribution).toBe(400);
    expect(monthlyFiSpending).toBe(2535);
  });
});

describe('choosing months to average', () => {
  const monthsBackFrom = (newest: string, count: number) => {
    const [year = 0, month = 0] = newest.split('-').map(Number);
    return Array.from({ length: count }, (_, i) => {
      const index = year * 12 + month - 1 - i;
      const monthNumber = String((index % 12) + 1).padStart(2, '0');
      return {
        month: `${Math.floor(index / 12)}-${monthNumber}-01`,
        categories: [],
      };
    });
  };
  const chosenRange = (
    months: ReturnType<typeof monthsBackFrom>,
    choice: MonthChoice,
    today: string,
  ) => {
    const chosen = chooseMonths(months, choice, today);
    return [chosen.at(-1)?.month, chosen[0]?.month];
  };

  it.each<[MonthChoice, string, string]>([
    ['all', '2024-06-01', '2026-03-01'],
    ['all-complete', '2024-07-01', '2026-02-01'],
    ['last-year', '2025-01-01', '2025-12-01'],
    ['last-12', '2025-04-01', '2026-03-01'],
    ['year-to-date', '2026-01-01', '2026-03-01'],
    ['current', '2026-03-01', '2026-03-01'],
  ])('%s covers %s to %s', (choice, from, to) => {
    const months = monthsBackFrom('2026-04', 23);

    expect(chosenRange(months, choice, '2026-03-15')).toEqual([from, to]);
  });

  it('still chooses a month when a new budget has no earlier ones', () => {
    const months = monthsBackFrom('2026-03', 1);

    for (const choice of ['all-complete', 'last-year'] as const) {
      expect(chosenRange(months, choice, '2026-03-15')).toEqual([
        '2026-03-01',
        '2026-03-01',
      ]);
    }
  });
});
