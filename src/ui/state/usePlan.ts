import { createContext, use, type Dispatch } from 'react';
import type { Month } from '../../engine/month';
import type { NetWorthPoint } from '../../results/netWorth';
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

export interface FiDates {
  full: Month | null;
  lean: Month | null;
}

export interface Forecast {
  fiDates: FiDates;
  netWorth: NetWorthPoint[];
}

interface PlanContextValue extends Partial<Forecast> {
  settings: Settings;
  people: HouseholdPerson[];
  planChanges: PlanChange[];
  snapshot: Snapshot | undefined;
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
