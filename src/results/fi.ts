import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow } from '../engine/types';

export const HORIZON_MONTHS = 720;

const DEFAULT_LEAN_SHARE = 0.7;

export interface Goals {
  retirementMonth: Month;
  leanAnnualSpending?: number;
}

export const spendingAfterAllPlannedChanges = (input: EngineInput): number =>
  input.events.reduce(
    (sum, e) => (e.kind === 'spending' ? sum + e.annualAmount : sum),
    input.annualSpending,
  );

export const afterTaxFiTarget = (
  input: EngineInput,
  annualSpending = spendingAfterAllPlannedChanges(input),
): number =>
  (annualSpending * (1 + input.spendingBuffer)) / input.withdrawalRate;

export const afterTaxLeanFiTarget = (
  input: EngineInput,
  goals: Pick<Goals, 'leanAnnualSpending'>,
): number =>
  goals.leanAnnualSpending
    ? afterTaxFiTarget(input, goals.leanAnnualSpending)
    : afterTaxFiTarget(input) * DEFAULT_LEAN_SHARE;

export const balanceNeededBeforeTax = (
  target: number,
  row: MonthRow,
): number => (row.afterTax > 0 ? (target * row.total) / row.afterTax : target);

export const shareOfTargetNeededToCoast = (
  returns: ReturnPath,
  retirementIndex: number,
  length: number,
): number[] => {
  const shares = new Array<number>(length).fill(1);
  let share = 1;
  for (
    let i =
      Math.min(retirementIndex, returns.monthlyRealGrowthFactors.length) - 1;
    i >= 0;
    i--
  ) {
    share /= returns.monthlyRealGrowthFactors[i]!;
    if (i < length) {
      shares[i] = share;
    }
  }
  return shares;
};
