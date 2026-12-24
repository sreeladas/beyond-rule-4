import { createContext, use, type Dispatch } from 'react';
import type { Month } from '../../engine/month';
import type { PersonAge } from '../../results/ages';
import type { Goal, Progress } from '../../results/goals';
import type { CategoryImpact } from '../../results/impact';
import type { ContributionToRetire } from '../../results/minimumContribution';
import type { NetWorthOverTime } from '../../results/netWorth';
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
  monthlyContribution: number;
  netWorth: NetWorthOverTime;
  agesIn: (month: Month) => PersonAge[];
}

interface PlanContextValue {
  settings: Settings;
  people: HouseholdPerson[];
  planChanges: PlanChange[];
  snapshot: Snapshot | undefined;
  currency: string;
  forecast: Forecast | undefined;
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
