import { parseMonth, type Month } from '../engine/month';
import { DEFAULT_TAX_RATES } from '../engine/tax';
import {
  HOUSEHOLD,
  type Account,
  type EngineEvent,
  type EngineInput,
  type Person,
  type RegisteredType,
  type Room,
} from '../engine/types';
import type {
  HouseholdPerson,
  PlanChange,
  SavedPlan,
} from '../storage/savedPlan';
import { categorySpending } from '../ynab/categories';
import {
  chooseMonths,
  type Snapshot,
  type SnapshotAccount,
} from '../ynab/load';
import { categoryOverrides, type CategoryOverrides } from './categoryOverrides';

const REGISTERED_TYPES: RegisteredType[] = ['tax-free', 'tax-deferred'];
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

export const ownerOf = (account: SnapshotAccount, household: HouseholdPerson[]) => {
  const [firstWord = ''] = account.name.trim().toLowerCase().split(/\s+/);
  const owner = household.find(
    ({ name }) => name.trim().toLowerCase() === firstWord,
  );
  return owner?.name ?? HOUSEHOLD;
};

export const highest = (amounts: (number | undefined)[]) => {
  const noted = amounts.filter((amount) => amount !== undefined);
  return noted.length > 0 ? Math.max(...noted) : undefined;
};

export const toPerson = (id: string, owned: SnapshotAccount[]): Person => ({
  id,
  monthlyTakeHome: highest(owned.map((a) => a.settings.monthlyTakeHome)),
  annualIncome: highest(owned.map((a) => a.settings.annualIncome)),
});

const hasRoomNote = ({ settings }: SnapshotAccount) =>
  settings.annualIncome !== undefined ||
  (REGISTERED_TYPES.some((type) => type === settings.taxType) &&
    (settings.roomAvailable !== undefined ||
      settings.roomAddedPerYear !== undefined));

const toRooms = (owner: string, owned: SnapshotAccount[]): Room[] =>
  REGISTERED_TYPES.map((type) => {
    const ofType = owned.filter((a) => a.settings.taxType === type);
    return {
      owner,
      type,
      available: highest(ofType.map((a) => a.settings.roomAvailable)) ?? 0,
      addedPerYear: highest(ofType.map((a) => a.settings.roomAddedPerYear)),
    };
  });

export const balanceAndContribution = (
  owner: string,
  { savingsBalance, settings }: SnapshotAccount,
): Account[] => {
  const { taxType = 'taxable', monthlyContribution = 0 } = settings;
  const contributionType = owner === HOUSEHOLD ? 'taxable' : taxType;
  return [
    { owner, type: taxType, balance: savingsBalance, monthlyContribution: 0 },
    { owner, type: contributionType, balance: 0, monthlyContribution },
  ].filter((a) => a.balance !== 0 || a.monthlyContribution !== 0);
};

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
  const household = people.map(({ name }) => ({
    name,
    owned: snapshot.accounts.filter((a) => ownerOf(a, people) === name),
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
