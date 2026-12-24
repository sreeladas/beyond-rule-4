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
import { agesIn } from '../../results/ages';
import { coastDates } from '../../results/coast';
import {
  HORIZON_MONTHS,
  spendingAfterAllPlannedChanges,
} from '../../results/fi';
import { progressToGoals } from '../../results/goals';
import {
  impactOfCuttingEach,
  monthsLaterIfSpendingMoreAndSavingTheSame,
} from '../../results/impact';
import { fiMonth } from '../../results/milestones';
import {
  contributionToRetire,
  totalMonthlyContribution,
} from '../../results/minimumContribution';
import { netWorthOverTime } from '../../results/netWorth';
import { loadPlan, savePlan, type SavedPlan } from '../../storage/savedPlan';
import { loadSampleData, type Snapshot } from '../../ynab/load';
import { savedToken, signOut } from '../../ynab/signIn';
import { todaysDate } from '../format/dates';
import { PlanContext, type Forecast, type PlanAction } from './usePlan';

const EXTRA_MONTHLY_SPENDING = 250;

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

const expectedForecast = (
  snapshot: Snapshot,
  savedPlan: SavedPlan,
  today: string,
): Forecast => {
  const plan = assemblePlan(snapshot, savedPlan, today);
  const input = { ...plan.input, months: HORIZON_MONTHS };
  const returns = steadyReturn(EXPECTED, plan.annualReturn, HORIZON_MONTHS);
  const simulation = simulate(input, returns);
  const reachesFi = fiMonth(simulation, input);
  const { retirementMonth } = plan;
  const coast =
    retirementMonth === undefined
      ? undefined
      : coastDates(input, returns, retirementMonth);
  return {
    progress: progressToGoals(
      input,
      returns,
      simulation.rows[0]!,
      reachesFi,
      coast,
    ),
    contributionNeeded: (goal) =>
      retirementMonth === undefined
        ? undefined
        : contributionToRetire(
            input,
            returns,
            retirementMonth,
            goal.retirementMonth ?? retirementMonth,
          ),
    expenseImpact: () => ({
      categories: impactOfCuttingEach(
        input,
        plan.fiSpendingByCategory,
        returns,
        retirementMonth,
      ),
      extraSpending: {
        monthlyAmount: EXTRA_MONTHLY_SPENDING,
        monthsLater: monthsLaterIfSpendingMoreAndSavingTheSame(
          input,
          EXTRA_MONTHLY_SPENDING,
          returns,
        ),
      },
    }),
    needsRetirementDate: retirementMonth === undefined,
    spending: {
      now: input.annualSpending,
      afterPlanChanges: spendingAfterAllPlannedChanges(input),
    },
    monthlyContribution: totalMonthlyContribution(input),
    agesIn: (month) => agesIn(month, savedPlan.people),
    netWorth: netWorthOverTime(
      simulation,
      input,
      returns,
      reachesFi,
      retirementMonth,
    ),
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

  const forecast = useMemo(
    () => snapshot && expectedForecast(snapshot, savedPlan, today),
    [snapshot, savedPlan, today],
  );

  const value = useMemo(
    () => ({
      settings: savedPlan.settings,
      people: savedPlan.people,
      planChanges: savedPlan.planChanges,
      snapshot,
      currency: savedPlan.settings.currency ?? snapshot?.currency ?? 'CAD',
      forecast,
      token,
      signInExpired,
      dispatch,
    }),
    [savedPlan, snapshot, forecast, token, signInExpired],
  );

  return <PlanContext value={value}>{children}</PlanContext>;
};
