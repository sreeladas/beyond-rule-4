import { createContext, use, type Dispatch } from 'react';
import type { Month } from '../../engine/month';
import type { Account } from '../../engine/types';
import type { CategoryOverrides } from '../../plan/categoryOverrides';
import type { TriedAmounts } from '../../results/tryAmounts';
import type { PersonAge } from '../../results/ages';
import type { Goal, Progress } from '../../results/goals';
import type { CategoryImpact } from '../../results/impact';
import type { ContributionToRetire } from '../../results/minimumContribution';
import type { NetWorthOverTime } from '../../results/netWorth';
import type { AmountRange } from '../../results/ranges';
import type {
  HouseholdPerson,
  PlanChange,
  Settings,
} from '../../storage/savedPlan';
import type { Snapshot } from '../../ynab/load';

export type PlanAction =
  | { type: 'change-settings'; changes: Partial<Settings> }
  | { type: 'replace-people'; people: HouseholdPerson[] }
  | { type: 'replace-plan-changes'; planChanges: PlanChange[] }
  | { type: 'replace-snapshot'; snapshot: Snapshot | undefined }
  | { type: 'fail-budget-load' }
  | { type: 'try-amounts'; amounts: TriedAmounts }
  | { type: 'stop-trying-amounts' }
  | { type: 'open-tour' }
  | { type: 'finish-tour' }
  | { type: 'show-plan-changes'; isOpen: boolean }
  | { type: 'sign-out'; expired: boolean };

export interface ExpenseImpact {
  categories: CategoryImpact[];
  extraSpending: { monthlyAmount: number; monthsLater: number | null };
}

export interface Forecast {
  progress: Progress;
  contributionNeeded: (goal: Goal) => ContributionToRetire | undefined;
  expenseImpact: () => ExpenseImpact;
  needsRetirementDate: boolean;
  spending: { now: number; afterPlanChanges: number };
  categoryOverrides: CategoryOverrides;
  monthlyContribution: number;
  netWorth: NetWorthOverTime;
  netWorthRangeByMonth: () => AmountRange[];
  agesIn: (month: Month) => PersonAge[];
}

interface PlanContextValue {
  settings: Settings;
  people: HouseholdPerson[];
  planChanges: PlanChange[];
  tourSeen: boolean;
  isTourOpen: boolean;
  isPlanChangesOpen: boolean;
  snapshot: Snapshot | undefined;
  isBudgetLoading: boolean;
  budgetLoadFailed: boolean;
  currency: string;
  budgetCurrency: string;
  forecast: Forecast | undefined;
  actualForecast: Forecast | undefined;
  actualAmounts:
    | { netWorth: number; accounts: Account[]; monthlyContribution: number }
    | undefined;
  token: string | undefined;
  signInExpired: boolean;
  dispatch: Dispatch<PlanAction>;
}

export const PlanContext = createContext<PlanContextValue | undefined>(
  undefined,
);

export const usePlan = () => {
  const plan = use(PlanContext);
  if (!plan) throw new Error('usePlan needs a PlanProvider above it');
  return plan;
};

// Apart from the plan, so moving a slider re-renders only the sliders until the
// forecast catches up.
export const TriedAmountsContext = createContext<TriedAmounts>({});

export const useTriedAmounts = () => use(TriedAmountsContext);
