import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow } from '../engine/types';
import type { CoastDate, CoastDates } from './coast';
import {
  afterTaxFiTarget,
  balanceNeededBeforeTax,
  shareOfTargetNeededToCoast,
} from './fi';

export type GoalId =
  | 'coast-five-years-later'
  | 'coast'
  | 'coast-five-years-earlier'
  | 'fi';

export interface Goal {
  id: GoalId;
  neededToday: number;
  shareReached: number;
  shareOfFi: number;
  month: Month | null;
  retirementMonth?: Month;
  isOnTrack?: boolean;
}

export interface Progress {
  netWorth: number;
  netWorthShareOfFi: number;
  goals: Goal[];
}

const shareUpToAll = (amount: number, of: number) =>
  of > 0 ? Math.min(1, amount / of) : 1;

export const progressToGoals = (
  input: EngineInput,
  returns: ReturnPath,
  today: MonthRow,
  fiMonth: Month | null,
  coast: CoastDates | undefined,
): Progress => {
  const target = afterTaxFiTarget(input);
  const fiToday = balanceNeededBeforeTax(target, today);

  const goal = (
    id: GoalId,
    shareOfTarget: number,
    month: Month | null,
    retirementMonth?: Month,
  ): Goal => {
    const neededToday = fiToday * shareOfTarget;
    return {
      id,
      neededToday,
      shareReached: shareUpToAll(today.total, neededToday),
      shareOfFi: shareOfTarget,
      month,
      retirementMonth,
      isOnTrack:
        retirementMonth === undefined
          ? undefined
          : month !== null && month <= retirementMonth,
    };
  };
  const coastGoal = (id: GoalId, date: CoastDate | undefined): Goal[] => {
    if (!date) return [];
    const [share = 1] = shareOfTargetNeededToCoast(
      returns,
      date.retirementMonth - input.startMonth,
      1,
    );
    return [goal(id, share, date.month, date.retirementMonth)];
  };

  return {
    netWorth: today.total,
    netWorthShareOfFi: shareUpToAll(today.total, fiToday),
    goals: [
      ...coastGoal('coast-five-years-later', coast?.fiveYearsLater),
      ...coastGoal('coast', coast?.asPlanned),
      ...coastGoal('coast-five-years-earlier', coast?.fiveYearsEarlier),
      goal('fi', 1, fiMonth, coast?.asPlanned.retirementMonth),
    ],
  };
};
