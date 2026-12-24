import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { coastDate } from './coast';
import { afterTaxFiTarget, spendingAfterAllPlannedChanges } from './fi';
import { fiMonth } from './milestones';

export interface CategoryToCut {
  id: string;
  name: string;
  monthlyAmount: number;
}

export type CutEffect =
  | { kind: 'sooner'; months: number }
  | { kind: 'now-in-reach'; month: Month }
  | { kind: 'already-reached' }
  | { kind: 'out-of-reach' };

export interface CategoryImpact extends CategoryToCut {
  onFi: CutEffect;
  onCoast?: CutEffect;
}

const withCutInvested = (
  input: EngineInput,
  monthlyAmount: number,
): EngineInput => ({
  ...input,
  annualSpending: input.annualSpending - monthlyAmount * 12,
  accounts: [
    ...input.accounts,
    {
      owner: HOUSEHOLD,
      type: 'tax-free',
      balance: 0,
      monthlyContribution: monthlyAmount,
    },
  ],
});

export const impactOfCuttingEach = (
  input: EngineInput,
  categories: CategoryToCut[],
  returns: ReturnPath,
  retirementMonth?: Month,
): CategoryImpact[] => {
  const datesReached = (plan: EngineInput) => {
    const simulation = simulate(plan, returns);
    return {
      fi: fiMonth(simulation, plan),
      coast:
        retirementMonth === undefined || retirementMonth <= plan.startMonth
          ? undefined
          : coastDate(simulation, plan, returns, retirementMonth).month,
    };
  };
  const effect = (before: Month | null, after: Month | null): CutEffect => {
    if (before === input.startMonth) return { kind: 'already-reached' };
    if (after === null) return { kind: 'out-of-reach' };
    if (before === null) return { kind: 'now-in-reach', month: after };
    return { kind: 'sooner', months: before - after };
  };

  const before = datesReached(input);
  return categories
    .toSorted((a, b) => b.monthlyAmount - a.monthlyAmount)
    .map((category) => {
      const after = datesReached(
        withCutInvested(input, category.monthlyAmount),
      );
      return {
        ...category,
        onFi: effect(before.fi, after.fi),
        onCoast:
          before.coast === undefined || after.coast === undefined
            ? undefined
            : effect(before.coast, after.coast),
      };
    });
};

export const monthsLaterIfSpendingMoreAndSavingTheSame = (
  input: EngineInput,
  monthlyAmount: number,
  returns: ReturnPath,
): number | null => {
  const simulation = simulate(input, returns);
  const before = fiMonth(simulation, input);
  const after = fiMonth(
    simulation,
    input,
    afterTaxFiTarget(
      input,
      spendingAfterAllPlannedChanges(input) + monthlyAmount * 12,
    ),
  );
  return before === null || after === null ? null : after - before;
};
