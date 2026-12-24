import {
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import { loadPlan, savePlan, type SavedPlan } from '../../storage/savedPlan';
import type { Snapshot } from '../../ynab/load';
import { PlanContext, type PlanAction } from './usePlan';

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

export const PlanProvider = ({ children }: { children: ReactNode }) => {
  const [loadedPlan] = useState(loadPlan);
  const [{ savedPlan, snapshot }, dispatch] = useReducer(reducePlan, {
    savedPlan: loadedPlan,
  });

  useEffect(() => {
    if (savedPlan !== loadedPlan) savePlan(savedPlan);
  }, [savedPlan, loadedPlan]);

  const value = useMemo(
    () => ({
      settings: savedPlan.settings,
      people: savedPlan.people,
      planChanges: savedPlan.planChanges,
      snapshot,
      dispatch,
    }),
    [savedPlan, snapshot],
  );

  return <PlanContext value={value}>{children}</PlanContext>;
};
