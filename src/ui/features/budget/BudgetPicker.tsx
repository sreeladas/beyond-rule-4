import { useEffect, useEffectEvent, useState } from 'react';
import { isExpiredSignIn, listBudgets, loadBudget } from '../../../ynab/load';
import { Button } from '../../components/ui/button';
import { Label } from '../../components/ui/label';
import { usePlan } from '../../state/usePlan';

const BudgetMenu = ({ token }: { token: string }) => {
  const { settings, snapshot, dispatch } = usePlan();
  const [budgets, setBudgets] = useState<{ id: string; name: string }[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const budgetId = budgets?.find(({ id }) => id === settings.budgetId)?.id;

  const handleError = useEffectEvent((error: unknown) =>
    isExpiredSignIn(error)
      ? dispatch({ type: 'sign-out', expired: true })
      : setFailed(true),
  );

  useEffect(() => {
    let isLatest = true;
    listBudgets(token).then(
      (list) => isLatest && setBudgets(list),
      (error: unknown) => isLatest && handleError(error),
    );
    return () => {
      isLatest = false;
    };
  }, [token, attempt]);

  useEffect(() => {
    if (!budgetId) return;
    let isLatest = true;
    loadBudget(token, budgetId).then(
      (loaded) =>
        isLatest && dispatch({ type: 'replace-snapshot', snapshot: loaded }),
      (error: unknown) => isLatest && handleError(error),
    );
    return () => {
      isLatest = false;
    };
  }, [token, budgetId, attempt, dispatch]);

  const chooseBudget = (id: string) => {
    setFailed(false);
    dispatch({ type: 'replace-snapshot', snapshot: undefined });
    dispatch({ type: 'change-settings', changes: { budgetId: id } });
  };

  const retry = () => {
    setFailed(false);
    setAttempt(attempt + 1);
  };

  const isLoading = !failed && (!budgets || (budgetId && !snapshot));

  return (
    <>
      {budgets && (
        <>
          <Label htmlFor="budget">Budget</Label>
          <select
            id="budget"
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
        </>
      )}
      {isLoading && <p role="status">Loading from YNAB…</p>}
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
    <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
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
