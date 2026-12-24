import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import { EXPECTED, steadyReturn } from '../../engine/returns';
import { simulate } from '../../engine/simulate';
import { assemblePlan } from '../../plan/assemblePlan';
import { afterTaxLeanFiTarget, HORIZON_MONTHS } from '../../results/fi';
import { fiMonth } from '../../results/milestones';
import { loadPlan, savePlan, type SavedPlan } from '../../storage/savedPlan';
import { loadSampleData, type Snapshot } from '../../ynab/load';
import { savedToken, signOut } from '../../ynab/signIn';
import { todaysDate } from '../format/dates';
import { PlanContext, type FiDates, type PlanAction } from './usePlan';

interface PlanState {
  savedPlan: SavedPlan;
  snapshot?: Snapshot;
  token?: string;
  signInExpired: boolean;
}

const reducePlan = (state: PlanState, action: PlanAction): PlanState => {
  const { savedPlan } = state;
  const withSaved = (changes: Partial<SavedPlan>) => ({
    ...state,
    savedPlan: { ...savedPlan, ...changes },
  });

  switch (action.type) {
    case 'change-settings':
      return withSaved({
        settings: { ...savedPlan.settings, ...action.changes },
      });
    case 'replace-people':
      return withSaved({ people: action.people });
    case 'replace-plan-changes':
      return withSaved({ planChanges: action.planChanges });
    case 'replace-snapshot':
      return { ...state, snapshot: action.snapshot };
    case 'sign-out':
      return {
        ...state,
        token: undefined,
        signInExpired: action.expired,
        snapshot: loadSampleData(),
      };
  }
};

const startingState = (savedPlan: SavedPlan): PlanState => {
  const token = savedToken();
  return {
    savedPlan,
    token,
    signInExpired: false,
    snapshot: token ? undefined : loadSampleData(),
  };
};

const expectedFiDates = (
  snapshot: Snapshot,
  savedPlan: SavedPlan,
  today: string,
): FiDates => {
  const plan = assemblePlan(snapshot, savedPlan, today);
  const input = { ...plan.input, months: HORIZON_MONTHS };
  const simulation = simulate(
    input,
    steadyReturn(EXPECTED, plan.annualReturn, HORIZON_MONTHS),
  );
  return {
    full: fiMonth(simulation, input),
    lean: fiMonth(simulation, input, afterTaxLeanFiTarget(input, plan)),
  };
};

export const PlanProvider = ({ children }: { children: ReactNode }) => {
  const [loadedPlan] = useState(loadPlan);
  const [today] = useState(todaysDate);
  const [{ savedPlan, snapshot, token, signInExpired }, dispatch] = useReducer(
    reducePlan,
    loadedPlan,
    startingState,
  );

  useEffect(() => {
    if (savedPlan !== loadedPlan) savePlan(savedPlan);
  }, [savedPlan, loadedPlan]);

  useEffect(() => {
    if (!token) signOut();
  }, [token]);

  const { theme } = savedPlan.settings;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme !== 'light');
  }, [theme]);

  const fiDates = useMemo(
    () => snapshot && expectedFiDates(snapshot, savedPlan, today),
    [snapshot, savedPlan, today],
  );

  const value = useMemo(
    () => ({
      settings: savedPlan.settings,
      people: savedPlan.people,
      planChanges: savedPlan.planChanges,
      snapshot,
      fiDates,
      token,
      signInExpired,
      dispatch,
    }),
    [savedPlan, snapshot, fiDates, token, signInExpired],
  );

  return <PlanContext value={value}>{children}</PlanContext>;
};
