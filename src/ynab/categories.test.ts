import { describe, expect, it } from 'vitest';
import {
  categorySpending,
  type YnabCategory,
  type YnabCategoryGroup,
} from './categories';

const category = (
  name: string,
  note?: string,
  hidden = false,
): YnabCategory => ({ id: name, name, note, hidden });

const group = (
  name: string,
  categories: YnabCategory[],
  hidden = false,
): YnabCategoryGroup => ({
  id: name,
  name,
  categories,
  hidden,
  deleted: false,
});

const monthSpending = (spent: Record<string, number>) => ({
  categories: Object.entries(spent).map(([id, dollars]) => ({
    id,
    activity: -dollars * 1000,
  })),
});

const spendingByCategory = (
  groups: YnabCategoryGroup[],
  months: ReturnType<typeof monthSpending>[],
  includeHidden = false,
) =>
  Object.fromEntries(
    categorySpending(groups, months, includeHidden)
      .flatMap((g) => g.categories)
      .map((c) => [c.name, [c.fiSpending, c.leanFiSpending]]),
  );

describe('category spending', () => {
  it('averages the months a category existed in', () => {
    const months = [
      monthSpending({ Rent: 1400, Gym: 50 }),
      monthSpending({ Rent: 1500.5 }),
    ];

    expect(
      spendingByCategory(
        [group('Bills', [category('Rent'), category('Gym')])],
        months,
      ),
    ).toEqual({ Rent: [1450.25, 1450.25], Gym: [50, 50] });
  });

  it('leaves investing and debt out of FI, and fun out of lean FI', () => {
    const groups = [
      group('Retirement 2050', [category('RRSP')]),
      group('Debt Payments', [category('Mortgage')]),
      group('Just for Fun', [category('Games')]),
    ];

    expect(
      spendingByCategory(groups, [
        monthSpending({ RRSP: 500, Mortgage: 2000, Games: 100 }),
      ]),
    ).toEqual({ RRSP: [0, 0], Mortgage: [0, 0], Games: [100, 0] });
  });

  it('lets notes replace the calculated spending', () => {
    const groups = [
      group('Debt Payments', [category('Car', 'ff fi 300')]),
      group('Bills', [
        category('Food', 'ff lean 400'),
        category('Rent', 'ff fi 0'),
      ]),
      group('Just for Fun', [category('Trips', 'ff lean')]),
    ];

    expect(
      spendingByCategory(groups, [
        monthSpending({ Car: 450, Food: 600, Rent: 1400, Trips: 200 }),
      ]),
    ).toEqual({
      Car: [300, 0],
      Food: [600, 400],
      Rent: [0, 0],
      Trips: [200, 200],
    });
  });

  it('flags only notes that change what counts as FI spending', () => {
    const groups = [
      group('Bills', [
        category('Phone', 'ff f 80'),
        category('Rent', 'ff f'),
        category('Food', 'ff lean 400'),
      ]),
      group('Debt Payments', [category('Car', 'ff f 300')]),
    ];
    const months = [monthSpending({ Phone: 45, Rent: 1400, Food: 600 })];

    expect(
      categorySpending(groups, months, false)
        .flatMap((g) => g.categories)
        .filter((c) => c.isOverridden)
        .map((c) => c.name),
    ).toEqual(['Phone', 'Car']);
  });

  it('counts a category that received more than it spent as zero', () => {
    expect(
      spendingByCategory(
        [group('Bills', [category('Refunds')])],
        [monthSpending({ Refunds: -80 })],
      ),
    ).toEqual({ Refunds: [0, 0] });
  });

  it('counts hidden categories only when asked to', () => {
    const groups = [
      group('Bills', [category('Rent'), category('Old', undefined, true)]),
      group('Old group', [category('Cable')], true),
    ];
    const months = [monthSpending({ Rent: 1400, Old: 30, Cable: 60 })];

    expect(spendingByCategory(groups, months)).toEqual({
      Rent: [1400, 1400],
      Old: [0, 0],
    });
    expect(spendingByCategory(groups, months, true)).toEqual({
      Rent: [1400, 1400],
      Old: [30, 30],
      Cable: [60, 60],
    });
  });
});
