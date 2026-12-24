import type { YnabBudget } from './load';

const SPENDING_BY_GROUP: Record<string, Record<string, number>> = {
  Housing: { Rent: 1400 },
  'Immediate Obligations': {
    Groceries: 380,
    Electric: 75,
    Internet: 60,
    Phone: 50,
  },
  Transportation: { Transportation: 130, 'Auto Insurance': 120 },
  'True Expenses': { Medical: 40, Clothing: 0 },
  'Quality of Life Goals': { 'Dining Out': 130, Vacation: 0 },
  'Financial Independence': { 'Retirement Savings': 300, 'Emergency Fund': 100 },
  'Just for Fun': { 'Fun Money': 150 },
};

const shown = { hidden: false, deleted: false };

const categories = Object.entries(SPENDING_BY_GROUP).flatMap(
  ([group, spending]) =>
    Object.entries(spending).map(([name, dollars]) => ({
      ...shown,
      id: `${group}/${name}`,
      name,
      category_group_id: group,
      activity: -dollars * 1000,
    })),
);

const account = { closed: false, deleted: false };

export const SAMPLE_BUDGET: YnabBudget = {
  id: 'sample',
  name: 'Sample Budget',
  accounts: [
    {
      ...account,
      id: 'retirement',
      name: 'Retirement Savings',
      type: 'otherAsset',
      note: 'ff +m 400',
      balance: 15000000,
    },
    {
      ...account,
      id: 'tfsa',
      name: 'TFSA',
      type: 'otherAsset',
      note: 'ff tfsa',
      balance: 2000000,
    },
    {
      ...account,
      id: 'checking',
      name: 'Checking',
      type: 'checking',
      balance: 3000000,
    },
    {
      ...account,
      id: 'savings',
      name: 'Savings',
      type: 'savings',
      balance: 5000000,
    },
  ],
  category_groups: Object.keys(SPENDING_BY_GROUP).map((name) => ({
    ...shown,
    id: name,
    name,
  })),
  categories,
  months: [{ month: '2026-01-01', categories }],
};
