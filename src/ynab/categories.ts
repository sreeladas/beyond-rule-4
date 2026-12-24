import { parseNote } from './notes';

export interface YnabCategory {
  id: string;
  name: string;
  hidden: boolean;
  note?: string | null;
}

export interface YnabCategoryGroup {
  id: string;
  name: string;
  hidden: boolean;
  deleted: boolean;
  categories: YnabCategory[];
}

export interface YnabMonth {
  categories: { id: string; activity: number }[];
}

export interface Category {
  id: string;
  name: string;
  averageSpent: number;
  fiSpending: number;
  leanFiSpending: number;
  isOverridden: boolean;
  isHidden: boolean;
}

export interface CategoryGroup {
  id: string;
  name: string;
  categories: Category[];
}

const INTERNAL_GROUPS = ['internal master category'];
const NOT_FI_SPENDING_GROUPS = [
  'fire',
  'financial independence',
  'investments',
  'retirement',
  'credit card payments',
  'debt payments',
];
const NOT_LEAN_FI_SPENDING_GROUPS = ['just for fun', 'quality of life goals'];

const nameIncludesAny = (group: YnabCategoryGroup, names: string[]) =>
  names.some((name) => group.name.toLowerCase().includes(name));

export const milliunitsToDollars = (milliunits: number) =>
  Math.round(milliunits / 10) / 100;

const averageMonthlySpending = (categoryId: string, months: YnabMonth[]) => {
  const spent = months
    .flatMap((month) => month.categories.filter((c) => c.id === categoryId))
    .map((c) => -c.activity);
  if (spent.length === 0) return 0;
  return milliunitsToDollars(spent.reduce((a, b) => a + b) / spent.length);
};

export function categorySpending(
  groups: YnabCategoryGroup[],
  months: YnabMonth[],
  includeHidden: boolean,
): CategoryGroup[] {
  const isShown = ({ hidden }: { hidden: boolean }) => includeHidden || !hidden;

  return groups
    .filter(
      (group) =>
        !group.deleted &&
        isShown(group) &&
        !nameIncludesAny(group, INTERNAL_GROUPS) &&
        group.categories.some(isShown),
    )
    .map((group) => {
      const groupCountsForFi = !nameIncludesAny(group, NOT_FI_SPENDING_GROUPS);
      const groupCountsForLeanFi = !nameIncludesAny(
        group,
        NOT_LEAN_FI_SPENDING_GROUPS,
      );

      const categories = group.categories.map((category) => {
        const averageSpent = averageMonthlySpending(category.id, months);
        const note = parseNote(category.note, averageSpent);
        const countsForFi =
          groupCountsForFi && isShown(category) && averageSpent > 0;
        const calculatedSpending = countsForFi ? averageSpent : 0;
        const fiSpending = note.fiSpending ?? calculatedSpending;
        const leanFiSpending =
          note.leanFiSpending ??
          (groupCountsForFi && groupCountsForLeanFi ? fiSpending : 0);
        const { id, name } = category;
        return {
          id,
          name,
          averageSpent,
          fiSpending,
          leanFiSpending,
          isOverridden: fiSpending !== calculatedSpending,
          isHidden: group.hidden || category.hidden,
        };
      });

      return { id: group.id, name: group.name, categories };
    });
}
