import { useEffect, useEffectEvent, useState } from 'react';
import type { Settings } from '../../../storage/savedPlan';
import { isExpiredSignIn, listBudgets, loadBudget } from '../../../ynab/load';
import { Button } from '../../components/ui/button';
import { usePlan } from '../../state/usePlan';

const MONTHS_LABELS: Record<Settings['monthsToAverage'], string> = {
  'last-12': 'last 12 months',
  'last-year': 'last calendar year',
  'year-to-date': 'year to date',
  current: 'this month',
  'all-complete': 'all full months',
  all: 'all months',
};

const SELECT_STYLE =
  'h-8 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

const MonthsMenu = () => {
  const { settings, dispatch } = usePlan();
  return (
    <>
      over
      <select
        aria-label="Average spending over"
        className={SELECT_STYLE}
        value={settings.monthsToAverage}
        onChange={({ target }) =>
          dispatch({
            type: 'change-settings',
            changes: {
              monthsToAverage: target.value as Settings['monthsToAverage'],
            },
          })
        }
      >
        {Object.entries(MONTHS_LABELS).map(([choice, label]) => (
          <option key={choice} value={choice}>
            {label}
          </option>
        ))}
      </select>
    </>
  );
};

const BudgetMenu = ({ token }: { token: string }) => {
  const { settings, isBudgetLoading, budgetLoadFailed, dispatch } = usePlan();
  const { budgetId } = settings;
  const [budgets, setBudgets] = useState<{ id: string; name: string }[]>();
  const [listFailed, setListFailed] = useState(false);
  const [listAttempt, setListAttempt] = useState(0);
  const [budgetAttempt, setBudgetAttempt] = useState(0);

  const chooseBudget = (id: string | undefined) => {
    dispatch({ type: 'replace-snapshot', snapshot: undefined });
    dispatch({ type: 'change-settings', changes: { budgetId: id } });
  };

  const showBudgets = useEffectEvent(
    (list: { id: string; name: string }[]) => {
      setBudgets(list);
      const isGone = budgetId && !list.some(({ id }) => id === budgetId);
      if (isGone) chooseBudget(undefined);
    },
  );

  const handleError = useEffectEvent(
    (error: unknown, showFailure: () => void) =>
      isExpiredSignIn(error)
        ? dispatch({ type: 'sign-out', expired: true })
        : showFailure(),
  );

  useEffect(() => {
    let isLatest = true;
    listBudgets(token).then(
      (list) => isLatest && showBudgets(list),
      (error: unknown) =>
        isLatest && handleError(error, () => setListFailed(true)),
    );
    return () => {
      isLatest = false;
    };
  }, [token, listAttempt]);

  useEffect(() => {
    if (!budgetId) return;
    let isLatest = true;
    loadBudget(token, budgetId).then(
      (loaded) =>
        isLatest && dispatch({ type: 'replace-snapshot', snapshot: loaded }),
      (error: unknown) =>
        isLatest &&
        handleError(error, () => dispatch({ type: 'fail-budget-load' })),
    );
    return () => {
      isLatest = false;
    };
  }, [token, budgetId, budgetAttempt, dispatch]);

  const retry = () => {
    if (listFailed) {
      setListFailed(false);
      setListAttempt(listAttempt + 1);
    }
    if (budgetLoadFailed) {
      dispatch({ type: 'replace-snapshot', snapshot: undefined });
      setBudgetAttempt(budgetAttempt + 1);
    }
  };

  const isListLoading = !budgets && !listFailed;
  const failed = listFailed || budgetLoadFailed;

  return (
    <>
      {budgets && (
        <div className="flex max-w-full items-center gap-2">
          Reading
          <select
            aria-label="Budget"
            className={SELECT_STYLE}
            value={budgetId ?? ''}
            onChange={(event) => chooseBudget(event.target.value)}
          >
            <option value="" disabled>
              Choose a budget
            </option>
            {budgets.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <MonthsMenu />
        </div>
      )}
      {(isListLoading || isBudgetLoading) && <p role="status">Loading from YNAB…</p>}
      {failed && (
        <>
          <p role="alert">Couldn’t load from YNAB.</p>
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        </>
      )}
    </>
  );
};

export const BudgetPicker = () => {
  const { token, signInExpired } = usePlan();

  return (
    <div className="mt-6 flex min-h-8 lg:mt-8 flex-wrap items-center gap-3 text-sm">
      {token ? (
        <BudgetMenu token={token} />
      ) : (
        <p>
          {signInExpired && 'Your YNAB sign-in has expired. '}
          These dates use sample data.
        </p>
      )}
    </div>
  );
};
