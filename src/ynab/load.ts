import * as ynab from 'ynab';
import {
  milliunitsToDollars,
  type YnabCategory,
  type YnabCategoryGroup,
  type YnabMonth,
} from './categories';
import { parseNote, type NoteSettings } from './notes';
import { SAMPLE_BUDGET } from './sampleData';

export interface YnabBudget {
  id: string;
  name: string;
  currency_format?: { iso_code: string } | null;
  accounts?: Pick<
    ynab.Account,
    'id' | 'name' | 'type' | 'note' | 'balance' | 'closed' | 'deleted'
  >[];
  category_groups?: Omit<YnabCategoryGroup, 'categories'>[];
  categories?: (YnabCategory & {
    category_group_id: string;
    deleted: boolean;
  })[];
  months?: DatedMonth[];
}

export interface DatedMonth extends YnabMonth {
  month: string;
}

export interface SnapshotAccount {
  id: string;
  name: string;
  savingsBalance: number;
  settings: NoteSettings;
}

export interface Snapshot {
  budgetId: string;
  budgetName: string;
  currency?: string;
  accounts: SnapshotAccount[];
  categoryGroups: YnabCategoryGroup[];
  monthsNewestFirst: DatedMonth[];
}

export type MonthChoice =
  | 'all'
  | 'all-complete'
  | 'last-year'
  | 'last-12'
  | 'year-to-date'
  | 'current';

const toSnapshot = (budget: YnabBudget): Snapshot => ({
  budgetId: budget.id,
  budgetName: budget.name,
  currency: budget.currency_format?.iso_code,
  accounts: (budget.accounts ?? [])
    .filter((account) => !account.closed && !account.deleted)
    .map(({ id, name, type, balance, note }) => {
      const settings = parseNote(note);
      return {
        id,
        name,
        savingsBalance:
          type === ynab.AccountType.OtherAsset
            ? (settings.balanceToCount ?? milliunitsToDollars(balance))
            : 0,
        settings,
      };
    }),
  categoryGroups: (budget.category_groups ?? []).map((group) => ({
    ...group,
    categories: (budget.categories ?? []).filter(
      (category) =>
        category.category_group_id === group.id && !category.deleted,
    ),
  })),
  // YNAB sends far more per category, too much to remember for a long history.
  monthsNewestFirst: (budget.months ?? [])
    .map(({ month, categories }) => ({
      month,
      categories: categories.map(({ id, activity }) => ({ id, activity })),
    }))
    .toSorted((a, b) => b.month.localeCompare(a.month)),
});

export async function listBudgets(token: string) {
  const { data } = await new ynab.API(token).plans.getPlans();
  return data.plans.map(({ id, name }) => ({ id, name }));
}

export async function loadBudget(
  token: string,
  budgetId: string,
): Promise<Snapshot> {
  const { data } = await new ynab.API(token).plans.getPlanById(budgetId);
  return toSnapshot(data.plan);
}

export const isExpiredSignIn = (error: unknown) =>
  (error as Partial<ynab.ErrorResponse> | undefined)?.error?.id === '401';

export const loadSampleData = () => toSnapshot(SAMPLE_BUDGET);

export function chooseMonths(
  monthsNewestFirst: DatedMonth[],
  choice: MonthChoice,
  today: string,
): DatedMonth[] {
  const current =
    monthsNewestFirst.find(({ month }) => month <= today) ??
    monthsNewestFirst[0];
  if (!current) return [];

  const upToCurrent = monthsNewestFirst.slice(
    monthsNewestFirst.indexOf(current),
  );
  const currentYear = Number(current.month.slice(0, 4));
  const inYear = (year: number) =>
    upToCurrent.filter(({ month }) => month.startsWith(`${year}-`));
  const unlessEmpty = (months: DatedMonth[], fallback: DatedMonth[]) =>
    months.length > 0 ? months : fallback;

  switch (choice) {
    case 'all':
      return upToCurrent;
    case 'all-complete':
      return unlessEmpty(upToCurrent.slice(1, -1), upToCurrent);
    case 'last-year':
      return unlessEmpty(inYear(currentYear - 1), [current]);
    case 'last-12':
      return upToCurrent.slice(0, 12);
    case 'year-to-date':
      return inYear(currentYear);
    case 'current':
      return [current];
  }
}
