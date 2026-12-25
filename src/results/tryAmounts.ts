import type { Month } from '../engine/month';
import type { EngineInput } from '../engine/types';
import { withTotal } from './accountTotals';
import type { GoalId, Progress } from './goals';

export interface TriedAmounts {
  netWorth?: number;
  monthlyContribution?: number;
}

export const withTriedAmounts = (
  input: EngineInput,
  { netWorth, monthlyContribution }: TriedAmounts,
): EngineInput => {
  const withBalance =
    netWorth === undefined ? input : withTotal(input, 'balance', netWorth);
  return monthlyContribution === undefined
    ? withBalance
    : withTotal(withBalance, 'monthlyContribution', monthlyContribution);
};

export interface TriedGoalDate {
  month: Month | null;
  monthsLater?: number;
}

export const triedGoalDate = (
  tried: Progress,
  actual: Progress,
  id: GoalId,
): TriedGoalDate | undefined => {
  const monthIn = ({ goals }: Progress) =>
    goals.find((goal) => goal.id === id)?.month;
  const month = monthIn(tried);
  const actualMonth = monthIn(actual);
  if (month === undefined) return undefined;
  return month === null || actualMonth == null
    ? { month }
    : { month, monthsLater: month - actualMonth };
};
