import type { Category } from '../ynab/categories';

export const MINOR_MONTHLY_DIFFERENCE = 50;

interface OverrideAmounts {
  monthlyAmount: number;
  averageSpent: number;
}

export interface OverriddenCategory extends OverrideAmounts {
  id: string;
  name: string;
}

export interface CategoryOverrides {
  largestShortfallFirst: OverriddenCategory[];
  miscellaneous?: OverrideAmounts & { count: number };
}

const shortfall = ({ monthlyAmount, averageSpent }: OverrideAmounts) =>
  averageSpent - monthlyAmount;

const isMinor = (override: OverrideAmounts) =>
  Math.abs(shortfall(override)) <= MINOR_MONTHLY_DIFFERENCE;

const combine = (overrides: OverrideAmounts[]) => ({
  count: overrides.length,
  monthlyAmount: overrides.reduce((sum, o) => sum + o.monthlyAmount, 0),
  averageSpent: overrides.reduce((sum, o) => sum + o.averageSpent, 0),
});

export const categoryOverrides = (
  categories: Category[],
): CategoryOverrides => {
  const overrides = categories
    .filter((c) => c.isOverridden && !c.isHidden)
    .map(({ id, name, fiSpending, averageSpent }) => ({
      id,
      name,
      monthlyAmount: fiSpending,
      averageSpent,
    }));
  const minor = combine(overrides.filter(isMinor));
  return {
    largestShortfallFirst: overrides
      .filter((o) => !isMinor(o))
      .toSorted((a, b) => shortfall(b) - shortfall(a)),
    miscellaneous:
      shortfall(minor) > MINOR_MONTHLY_DIFFERENCE ? minor : undefined,
  };
};
