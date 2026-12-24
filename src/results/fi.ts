import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow } from '../engine/types';

export const HORIZON_MONTHS = 720;

const DEFAULT_LEAN_SHARE = 0.7;

export interface Goals {
  retirementMonth: Month;
  leanAnnualSpending?: number;
}

// FI has to support spending for good, so it counts every planned change to
// spending, including ones that haven't started.
export const longRunSpending = (input: EngineInput): number =>
  input.events.reduce(
    (sum, e) => (e.kind === 'spending' ? sum + e.annualAmount : sum),
    input.annualSpending,
  );

// Savings needed once the tax on withdrawing them is paid.
export const fiTarget = (
  input: EngineInput,
  annualSpending = longRunSpending(input),
): number => annualSpending / input.withdrawalRate;

export const leanFiTarget = (input: EngineInput, goals: Goals): number =>
  goals.leanAnnualSpending
    ? fiTarget(input, goals.leanAnnualSpending)
    : fiTarget(input) * DEFAULT_LEAN_SHARE;

// The balance that leaves `target` after tax, given this month's accounts.
export const beforeTax = (target: number, row: MonthRow): number =>
  row.afterTax > 0 ? (target * row.total) / row.afterTax : target;

// For each month, the share of the target that would grow into all of it by
// `retirementIndex` with nothing more added.
export const coastShares = (
  returns: ReturnPath,
  retirementIndex: number,
  length: number,
): number[] => {
  const shares = new Array<number>(length).fill(1);
  let share = 1;
  for (
    let i = Math.min(retirementIndex, returns.factors.length) - 1;
    i >= 0;
    i--
  ) {
    share /= returns.factors[i]!;
    if (i < length) {
      shares[i] = share;
    }
  }
  return shares;
};
