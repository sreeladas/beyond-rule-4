import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import { EXPECTED, lowHighReturns, steadyReturn } from '../../engine/returns';
import { simulate } from '../../engine/simulate';
import { assemblePlan, type AssembledPlan } from '../../plan/assemblePlan';
import { totalOf } from '../../results/accountTotals';
import {
  onePerOwnerAndType,
  withTriedAmounts,
  type TriedAmounts,
} from '../../results/tryAmounts';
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
import { contributionToRetire } from '../../results/minimumContribution';
import { netWorthOverTime } from '../../results/netWorth';
import { netWorthRangeByMonth } from '../../results/ranges';
import {
  loadPlan,
  savePlan,
  type HouseholdPerson,
  type SavedPlan,
} from '../../storage/savedPlan';
import { loadSampleData, type Snapshot } from '../../ynab/load';
import { rememberedBudget } from '../../ynab/rememberedBudget';
import { savedToken, signOut } from '../../ynab/signIn';
import { todaysDate } from '../format/dates';
import { matchesMedia, PHONE_WIDTH } from '../lib/mediaQuery';
import {
  PlanContext,
  TriedAmountsContext,
  type Forecast,
  type PlanAction,
} from './usePlan';

const EXTRA_MONTHLY_SPENDING = 250;
// Kept for the tab, so the tour is still open on return from YNAB's sign-in.
const TOUR_OPEN_KEY = 'ff-tour-open';
const NOTHING_TRIED: TriedAmounts = {};

interface PlanState {
  savedPlan: SavedPlan;
  snapshot?: Snapshot;
  budgetLoadFailed: boolean;
  token?: string;
  signInExpired: boolean;
  isTourOpen: boolean;
  isPlanChangesOpen: boolean;
  triedAmounts: TriedAmounts;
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
      return {
        ...state,
        snapshot: action.snapshot,
        budgetLoadFailed: false,
        triedAmounts: NOTHING_TRIED,
      };
    case 'fail-budget-load':
      return { ...state, budgetLoadFailed: true };
    case 'try-amounts':
      return {
        ...state,
        triedAmounts: { ...state.triedAmounts, ...action.amounts },
      };
    case 'stop-trying-amounts':
      return { ...state, triedAmounts: NOTHING_TRIED };
    case 'open-tour':
      return { ...state, isTourOpen: true };
    case 'finish-tour':
      return { ...withSaved({ tourSeen: true }), isTourOpen: false };
    case 'show-plan-changes':
      return { ...state, isPlanChangesOpen: action.isOpen };
    case 'sign-out':
      return {
        ...state,
        token: undefined,
        signInExpired: action.expired,
        snapshot: loadSampleData(),
        budgetLoadFailed: false,
        triedAmounts: NOTHING_TRIED,
      };
  }
};

const startingState = (savedPlan: SavedPlan): PlanState => {
  const token = savedToken();
  return {
    savedPlan,
    token,
    signInExpired: false,
    budgetLoadFailed: false,
    isTourOpen: sessionStorage.getItem(TOUR_OPEN_KEY) !== null,
    isPlanChangesOpen: !matchesMedia(PHONE_WIDTH),
    triedAmounts: NOTHING_TRIED,
    snapshot: token
      ? rememberedBudget(savedPlan.settings.budgetId)
      : loadSampleData(),
  };
};

const expectedForecast = (
  plan: AssembledPlan,
  people: HouseholdPerson[],
  triedAmounts: TriedAmounts,
): Forecast => {
  const input = withTriedAmounts(
    { ...plan.input, months: HORIZON_MONTHS },
    triedAmounts,
  );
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
    categoryOverrides: plan.categoryOverrides,
    monthlyContribution: totalOf(input, 'monthlyContribution'),
    agesIn: (month) => agesIn(month, people),
    netWorth: netWorthOverTime(
      simulation,
      input,
      returns,
      reachesFi,
      retirementMonth,
    ),
    netWorthRangeByMonth: () =>
      netWorthRangeByMonth(input, lowHighReturns(plan.annualReturn)),
  };
};

export const PlanProvider = ({ children }: { children: ReactNode }) => {
  const [loadedPlan] = useState(loadPlan);
  const [today] = useState(todaysDate);
  const [
    {
      savedPlan,
      snapshot,
      budgetLoadFailed,
      token,
      signInExpired,
      isTourOpen,
      isPlanChangesOpen,
      triedAmounts,
    },
    dispatch,
  ] = useReducer(reducePlan, loadedPlan, startingState);

  useEffect(() => {
    if (savedPlan !== loadedPlan) savePlan(savedPlan);
  }, [savedPlan, loadedPlan]);

  useEffect(() => {
    if (!token) signOut();
  }, [token]);

  useEffect(() => {
    if (isTourOpen) sessionStorage.setItem(TOUR_OPEN_KEY, 'true');
    else sessionStorage.removeItem(TOUR_OPEN_KEY);
  }, [isTourOpen]);

  const { theme } = savedPlan.settings;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme !== 'light');
  }, [theme]);

  const plan = useMemo(
    () => snapshot && assemblePlan(snapshot, savedPlan, today),
    [snapshot, savedPlan, today],
  );
  const { people } = savedPlan;
  const actualForecast = useMemo(
    () => plan && expectedForecast(plan, people, NOTHING_TRIED),
    [plan, people],
  );
  // The forecast may lag behind a slider, so the slider itself stays smooth.
  const settledAmounts = useDeferredValue(triedAmounts);
  const forecast = useMemo(
    () =>
      settledAmounts === NOTHING_TRIED
        ? actualForecast
        : plan && expectedForecast(plan, people, settledAmounts),
    [plan, people, settledAmounts, actualForecast],
  );

  const budgetCurrency = snapshot?.currency ?? 'CAD';
  const value = useMemo(
    () => ({
      settings: savedPlan.settings,
      people: savedPlan.people,
      planChanges: savedPlan.planChanges,
      tourSeen: savedPlan.tourSeen,
      isTourOpen,
      isPlanChangesOpen,
      snapshot,
      isBudgetLoading:
        !!token &&
        !!savedPlan.settings.budgetId &&
        !snapshot &&
        !budgetLoadFailed,
      budgetLoadFailed,
      currency: savedPlan.settings.currency ?? budgetCurrency,
      budgetCurrency,
      forecast,
      actualForecast,
      actualAmounts: plan && {
        netWorth: totalOf(plan.input, 'balance'),
        accounts: onePerOwnerAndType(plan.input.accounts),
        monthlyContribution: actualForecast!.monthlyContribution,
      },
      token,
      signInExpired,
      dispatch,
    }),
    [
      savedPlan,
      snapshot,
      budgetCurrency,
      plan,
      forecast,
      actualForecast,
      budgetLoadFailed,
      token,
      signInExpired,
      isTourOpen,
      isPlanChangesOpen,
    ],
  );

  return (
    <PlanContext value={value}>
      <TriedAmountsContext value={triedAmounts}>{children}</TriedAmountsContext>
    </PlanContext>
  );
};
