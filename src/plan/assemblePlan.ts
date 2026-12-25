import { parseMonth, type Month } from '../engine/month';
import { DEFAULT_TAX_RATES } from '../engine/tax';
import type { EngineEvent, EngineInput } from '../engine/types';
import type {
  HouseholdPerson,
  PlanChange,
  SavedPlan,
} from '../storage/savedPlan';
import { categorySpending } from '../ynab/categories';
import { chooseMonths, type Snapshot } from '../ynab/load';
import { categoryOverrides, type CategoryOverrides } from './categoryOverrides';
import {
  accountsByOwner,
  balanceAndContribution,
  hasRoomNote,
  ownerOf,
  toPerson,
  toRooms,
} from './household';

const DEFAULT_RETIREMENT_AGE = 60;

export interface AssembledPlan {
  input: Omit<EngineInput, 'months'>;
  eventsToCompare: EngineEvent[];
  annualReturn: number;
  leanAnnualSpending: number;
  fiSpendingByCategory: { id: string; name: string; monthlyAmount: number }[];
  categoryOverrides: CategoryOverrides;
  retirementMonth?: Month;
  peopleMissingBirthdates: string[];
}

const toRetirement = ({
  name,
  retirementDate,
}: HouseholdPerson): EngineEvent[] =>
  retirementDate === undefined
    ? []
    : [
        {
          id: `retirement-${name}`,
          kind: 'retirement',
          month: parseMonth(retirementDate),
          owner: name,
        },
      ];

const splitPlanChange = (change: PlanChange): EngineEvent[] => {
  const { id, monthlySavingChange, annualSpendingChange, oneTimeAmount } =
    change;
  const month = parseMonth(change.startDate);
  const parts: EngineEvent[] = [];

  if (monthlySavingChange !== 0) {
    parts.push({
      id,
      kind: 'monthly',
      month,
      endsBefore: change.endDate ? parseMonth(change.endDate) : undefined,
      amount: monthlySavingChange,
      fixedPayment: change.fixedPayment,
    });
  }
  if (annualSpendingChange !== 0) {
    parts.push({
      id,
      kind: 'spending',
      month,
      annualAmount: annualSpendingChange,
    });
  }
  if (oneTimeAmount !== 0) {
    parts.push({ id, kind: 'one-time', month, amount: oneTimeAmount });
  }
  return parts;
};

const householdRetirement = (
  people: HouseholdPerson[],
): Pick<AssembledPlan, 'retirementMonth' | 'peopleMissingBirthdates'> => {
  const latest = (dates: (string | undefined)[]) =>
    dates
      .filter((date) => date !== undefined)
      .toSorted()
      .at(-1);

  const lastRetirement = latest(people.map((p) => p.retirementDate));
  if (lastRetirement !== undefined) {
    return {
      retirementMonth: parseMonth(lastRetirement),
      peopleMissingBirthdates: [],
    };
  }

  const peopleMissingBirthdates = people
    .filter((p) => p.birthdate === undefined)
    .map((p) => p.name);
  const youngestBirthdate = latest(people.map((p) => p.birthdate));
  return youngestBirthdate === undefined || peopleMissingBirthdates.length > 0
    ? { peopleMissingBirthdates }
    : {
        retirementMonth:
          parseMonth(youngestBirthdate) + DEFAULT_RETIREMENT_AGE * 12,
        peopleMissingBirthdates,
      };
};

export const hasStarted = ({ startDate }: PlanChange, today: string) =>
  startDate < today;

export const partStillAhead = (
  change: PlanChange,
  today: string,
): PlanChange | undefined => {
  if (!hasStarted(change, today)) return change;
  const { endDate, monthlySavingChange } = change;
  return endDate &&
    monthlySavingChange !== 0 &&
    parseMonth(endDate) > parseMonth(today)
    ? { ...change, annualSpendingChange: 0, oneTimeAmount: 0 }
    : undefined;
};

export const assemblePlan = (
  snapshot: Snapshot,
  { settings, people, planChanges }: SavedPlan,
  today: string,
): AssembledPlan => {
  const byOwner = accountsByOwner(snapshot.accounts, people);
  const household = people.map(({ name }) => ({
    name,
    owned: byOwner.get(name) ?? [],
  }));
  const roomIsLimited = household.some(({ owned }) => owned.some(hasRoomNote));
  const upcoming = (state: PlanChange['state']) =>
    planChanges
      .filter((change) => change.state === state)
      .map((change) => partStillAhead(change, today))
      .filter((change) => change !== undefined)
      .flatMap(splitPlanChange);
  const categories = categorySpending(
    snapshot.categoryGroups,
    chooseMonths(snapshot.monthsNewestFirst, settings.monthsToAverage, today),
    settings.includeHiddenCategories,
  ).flatMap((group) => group.categories);
  const annualTotal = (monthlyAmounts: number[]) =>
    monthlyAmounts.reduce((sum, amount) => sum + amount, 0) * 12;

  return {
    input: {
      startMonth: parseMonth(today),
      people: household.map(({ name, owned }) => toPerson(name, owned)),
      accounts: snapshot.accounts.flatMap((account) =>
        balanceAndContribution(ownerOf(account, people), account),
      ),
      room: roomIsLimited
        ? household.flatMap(({ name, owned }) => toRooms(name, owned))
        : [],
      annualSpending: annualTotal(categories.map((c) => c.fiSpending)),
      contributionGrowth: settings.contributionGrowthPercent / 100,
      inflation: settings.inflationPercent / 100,
      withdrawalRate: settings.withdrawalRatePercent / 100,
      spendingBuffer: settings.spendingBufferPercent / 100,
      tax: DEFAULT_TAX_RATES,
      events: [...people.flatMap(toRetirement), ...upcoming('on')],
    },
    eventsToCompare: upcoming('compare'),
    annualReturn: settings.annualReturnPercent / 100,
    leanAnnualSpending: annualTotal(categories.map((c) => c.leanFiSpending)),
    fiSpendingByCategory: categories
      .filter((c) => c.fiSpending > 0)
      .map(({ id, name, fiSpending }) => ({
        id,
        name,
        monthlyAmount: fiSpending,
      })),
    categoryOverrides: categoryOverrides(categories),
    ...householdRetirement(people),
  };
};
