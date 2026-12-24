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
import { todaysDate } from '../format/dates';
import { PlanContext, type FiDates, type PlanAction } from './usePlan';

interface PlanState {
  savedPlan: SavedPlan;
  snapshot?: Snapshot;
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
  }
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
  const [{ savedPlan, snapshot }, dispatch] = useReducer(
    reducePlan,
    loadedPlan,
    (savedPlan): PlanState => ({ savedPlan, snapshot: loadSampleData() }),
  );

  useEffect(() => {
    if (savedPlan !== loadedPlan) savePlan(savedPlan);
  }, [savedPlan, loadedPlan]);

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
      dispatch,
    }),
    [savedPlan, snapshot, fiDates],
  );

  return <PlanContext value={value}>{children}</PlanContext>;
};
