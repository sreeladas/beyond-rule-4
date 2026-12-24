import { WITHDRAWAL_ORDER } from './accounts';
import { inTodaysDollars, type Month } from './month';
import {
  HOUSEHOLD,
  type EngineInput,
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
  // Living costs that pay and contributions don't cover, after tax.
  shortfall: number;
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
): number =>
  input.events.reduce((sum, e) => {
    if (
      e.kind !== 'monthly' ||
      e.month > month ||
      (e.until !== undefined && month >= e.until)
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

// Take-home pay covers all household spending. What is left is saved on top of
// tax-deferred contributions, split like each person's other saving. A gap comes
// out of tax-deferred contributions first, which are pre-tax, so giving up $1 of
// them only frees part of a dollar to spend.
const retirementPhase = (
  input: EngineInput,
  month: Month,
  retired: Set<string>,
  contributions: Deposit[],
  realPay: (amount: number) => number,
): SavingPlan => {
  const spending = monthlySpending(input, month);
  const working = input.people.filter((p) => !retired.has(p.id));
  if (working.length === 0) {
    return { deposits: [], shortfall: spending };
  }

  const earners = working.filter((p) => p.monthlyTakeHome > 0);
  const contributionsOf = (id: string) =>
    contributions.filter((d) => d.owner === id);
  const unchanged = working
    .filter((p) => p.monthlyTakeHome <= 0)
    .flatMap((p) => contributionsOf(p.id));
  if (earners.length === 0) {
    return { deposits: unchanged, shortfall: 0 };
  }

  const taxDeferred = earners
    .flatMap((p) => contributionsOf(p.id))
    .filter((d) => d.type === 'tax-deferred');
  const takeHome = earners.reduce(
    (sum, p) => sum + realPay(p.monthlyTakeHome),
    0,
  );
  const takeHomeSum = { takeHome, spending, taxDeferred: total(taxDeferred) };
  const surplus = takeHome - spending;

  if (surplus < 0) {
    const spendableShare = 1 - input.tax.taxDeferredDeduction;
    const offered = total(taxDeferred);
    const givenUp = Math.min(offered, -surplus / spendableShare);
    return {
      deposits: [
        ...unchanged,
        ...(offered > 0 ? scale(taxDeferred, 1 - givenUp / offered) : []),
      ],
      shortfall: -surplus - givenUp * spendableShare,
      takeHomeSum,
    };
  }

  const fromSurplus = earners.flatMap((p) => {
    const share = (surplus * realPay(p.monthlyTakeHome)) / takeHome;
    const other = contributionsOf(p.id).filter(
      (d) => d.type !== 'tax-deferred',
    );
    return total(other) > 0
      ? scale(other, share / total(other))
      : [{ owner: p.id, type: 'taxable' as const, amount: share }];
  });
  return {
    deposits: [...unchanged, ...taxDeferred, ...fromSurplus],
    shortfall: 0,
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
  const realPay = (amount: number) =>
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
      amount: realPay(monthlyContribution),
    }));

  const retired = retiredOwners(input, month);
  const plan: SavingPlan =
    retired.size === 0
      ? { deposits: contributions, shortfall: 0 }
      : retirementPhase(input, month, retired, contributions, realPay);

  const net = monthlyAdjustment(input, month, yearsElapsed) - plan.shortfall;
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
      shortfall: 0,
    };
  }
  const { deposits, uncovered } = reduceDeposits(plan.deposits, -net);
  return { ...plan, deposits, shortfall: uncovered };
};
