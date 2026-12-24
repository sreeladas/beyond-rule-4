import { WITHDRAWAL_ORDER } from './accounts';
import { inTodaysDollars, type Month } from './month';
import {
  HOUSEHOLD,
  type EngineInput,
  type Person,
  type TakeHomeSum,
  type TaxType,
} from './types';

export interface Deposit {
  owner: string;
  type: TaxType;
  amount: number;
}

export interface SavingPlan {
  deposits: Deposit[];
  neededFromSavings: number;
  takeHomeSum?: TakeHomeSum;
}

const total = (deposits: Deposit[]): number =>
  deposits.reduce((sum, d) => sum + d.amount, 0);

const scale = (deposits: Deposit[], factor: number): Deposit[] =>
  deposits.map((d) => ({ ...d, amount: d.amount * factor }));

export const retiredOwners = (input: EngineInput, month: Month): Set<string> =>
  new Set(
    input.events.flatMap((e) =>
      e.kind === 'retirement' && e.month <= month ? [e.owner] : [],
    ),
  );

const monthlySpending = (input: EngineInput, month: Month): number =>
  input.events.reduce(
    (annual, e) =>
      e.kind === 'spending' && e.month <= month
        ? annual + e.annualAmount
        : annual,
    input.annualSpending,
  ) / 12;

const monthlyAdjustment = (
  input: EngineInput,
  month: Month,
  yearsElapsed: number,
  canRaiseSaving: boolean,
): number =>
  input.events.reduce((sum, e) => {
    if (
      e.kind !== 'monthly' ||
      e.month > month ||
      (e.endsBefore !== undefined && month >= e.endsBefore) ||
      (e.amount > 0 && !canRaiseSaving)
    ) {
      return sum;
    }
    return (
      sum +
      (e.fixedPayment
        ? inTodaysDollars(e.amount, yearsElapsed, input.inflation)
        : e.amount)
    );
  }, 0);

const hasTakeHome = (person: Person): boolean =>
  (person.monthlyTakeHome ?? 0) > 0;

const isSavingWhatTakeHomeLeaves = (
  { people }: EngineInput,
  retired: Set<string>,
): boolean => {
  const working = people.filter((p) => !retired.has(p.id));
  return retired.size > 0 && (working.length === 0 || working.some(hasTakeHome));
};

const planSavingAfterARetirement = (
  input: EngineInput,
  month: Month,
  retired: Set<string>,
  contributions: Deposit[],
  payInTodaysDollars: (amount: number) => number,
): SavingPlan => {
  const spending = monthlySpending(input, month);
  const working = input.people.filter((p) => !retired.has(p.id));
  if (working.length === 0) {
    return { deposits: [], neededFromSavings: spending };
  }

  const earners = working.filter((p) => hasTakeHome(p));
  const contributionsOf = (id: string) =>
    contributions.filter((d) => d.owner === id);
  const unchanged = working
    .filter((p) => !hasTakeHome(p))
    .flatMap((p) => contributionsOf(p.id));
  if (earners.length === 0) {
    return { deposits: unchanged, neededFromSavings: 0 };
  }

  const taxDeferred = earners
    .flatMap((p) => contributionsOf(p.id))
    .filter((d) => d.type === 'tax-deferred');
  const takeHome = earners.reduce(
    (sum, p) => sum + payInTodaysDollars(p.monthlyTakeHome ?? 0),
    0,
  );
  const takeHomeSum = { takeHome, spending, taxDeferred: total(taxDeferred) };
  const surplus = takeHome - spending;

  if (surplus < 0) {
    const spendablePerDollarGivenUp =
      1 - input.tax.marginalRateOnTaxDeferredDeductions;
    const offered = total(taxDeferred);
    const givenUp = Math.min(offered, -surplus / spendablePerDollarGivenUp);
    return {
      deposits: [
        ...unchanged,
        ...(offered > 0 ? scale(taxDeferred, 1 - givenUp / offered) : []),
      ],
      neededFromSavings: -surplus - givenUp * spendablePerDollarGivenUp,
      takeHomeSum,
    };
  }

  const fromSurplus = earners.flatMap((p) => {
    const share =
      (surplus * payInTodaysDollars(p.monthlyTakeHome ?? 0)) / takeHome;
    const other = contributionsOf(p.id).filter(
      (d) => d.type !== 'tax-deferred',
    );
    return total(other) > 0
      ? scale(other, share / total(other))
      : [{ owner: p.id, type: 'taxable' as const, amount: share }];
  });
  return {
    deposits: [...unchanged, ...taxDeferred, ...fromSurplus],
    neededFromSavings: 0,
    takeHomeSum,
  };
};

const reduceDeposits = (
  deposits: Deposit[],
  reduction: number,
): { deposits: Deposit[]; uncovered: number } => {
  let uncovered = reduction;
  const reduced = WITHDRAWAL_ORDER.flatMap((type) => {
    const ofType = deposits.filter((d) => d.type === type);
    const available = total(ofType);
    const cut = Math.min(available, uncovered);
    uncovered -= cut;
    return cut > 0 ? scale(ofType, 1 - cut / available) : ofType;
  });
  return { deposits: reduced, uncovered };
};

export const planSaving = (
  input: EngineInput,
  month: Month,
  yearsElapsed: number,
): SavingPlan => {
  const payInTodaysDollars = (amount: number) =>
    inTodaysDollars(
      amount * (1 + input.contributionGrowth) ** yearsElapsed,
      yearsElapsed,
      input.inflation,
    );
  const contributions = input.accounts
    .filter((a) => a.monthlyContribution > 0)
    .map(({ owner, type, monthlyContribution }) => ({
      owner,
      type,
      amount: payInTodaysDollars(monthlyContribution),
    }));

  const retired = retiredOwners(input, month);
  const plan: SavingPlan =
    retired.size === 0
      ? { deposits: contributions, neededFromSavings: 0 }
      : planSavingAfterARetirement(
          input,
          month,
          retired,
          contributions,
          payInTodaysDollars,
        );

  // Spending leaves out a paid-off mortgage, so what take-home leaves already
  // includes the freed-up payment.
  const canRaiseSaving = !isSavingWhatTakeHomeLeaves(input, retired);
  const net =
    monthlyAdjustment(input, month, yearsElapsed, canRaiseSaving) -
    plan.neededFromSavings;
  if (net >= 0) {
    return {
      ...plan,
      deposits:
        net > 0
          ? [
              ...plan.deposits,
              { owner: HOUSEHOLD, type: 'tax-free', amount: net },
            ]
          : plan.deposits,
      neededFromSavings: 0,
    };
  }
  const { deposits, uncovered } = reduceDeposits(plan.deposits, -net);
  return { ...plan, deposits, neededFromSavings: uncovered };
};
