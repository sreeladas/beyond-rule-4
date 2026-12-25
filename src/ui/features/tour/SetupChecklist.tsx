import { CircleCheckIcon, CircleIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { authorize } from '../../authorize';
import { Button } from '../../components/ui/button';
import { Dialog, DialogTrigger } from '../../components/ui/dialog';
import { usePlan } from '../../state/usePlan';
import { ProfileContent } from '../profile/ProfileDialog';

interface Step {
  name: string;
  hint: ReactNode;
  // Undefined until the budget loads, when it depends on that.
  isDone: boolean | undefined;
  action?: ReactNode;
}

const useSteps = (): Step[] => {
  const {
    token,
    snapshot,
    isBudgetLoading,
    actualAmounts,
    people,
    planChanges,
    dispatch,
  } = usePlan();
  const isConnected = isBudgetLoading ? undefined : !!token && !!snapshot;
  return [
    {
      name: 'Connect YNAB',
      hint: 'Then choose a budget, to replace the sample data with your own.',
      isDone: isConnected,
      action: !token && (
        <Button size="sm" onClick={authorize}>
          Connect
        </Button>
      ),
    },
    {
      name: 'Add your monthly contributions',
      hint: (
        <>
          In YNAB, add a note such as <code>ff tfsa ff +m 500</code> to each
          savings account, then reload this page.
        </>
      ),
      isDone: isConnected && !!actualAmounts?.monthlyContribution,
    },
    {
      name: 'Add the people in your household',
      hint: 'Their birthdates set when you could stop saving and still retire on time.',
      isDone:
        people.length > 0 &&
        people.every(({ birthdate }) => birthdate !== undefined),
      action: (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            Add people
          </Button>
        </DialogTrigger>
      ),
    },
    {
      name: 'Add what will change',
      hint: 'Such as a raise, a new home or paying off a mortgage.',
      isDone: planChanges.length > 0,
      action: (
        <Button variant="outline" size="sm" asChild>
          <a
            href="#plan-changes"
            onClick={() => dispatch({ type: 'show-plan-changes', isOpen: true })}
          >
            Go to Plan changes
          </a>
        </Button>
      ),
    },
  ];
};

const StepRow = ({ name, hint, isDone, action }: Step) => (
  <li className="flex flex-wrap items-center gap-x-3 gap-y-2">
    {isDone ? (
      <CircleCheckIcon
        role="img"
        aria-label="Done"
        className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
      />
    ) : (
      <CircleIcon
        role="img"
        aria-label="To do"
        className="size-5 shrink-0 text-muted-foreground"
      />
    )}
    <div className="min-w-0 flex-1">
      <p className={isDone ? 'text-muted-foreground' : 'font-medium'}>{name}</p>
      {!isDone && <p className="text-muted-foreground">{hint}</p>}
    </div>
    {!isDone && action}
  </li>
);

export const SetupChecklist = () => {
  const { tourSeen, isTourOpen, dispatch } = usePlan();
  const steps = useSteps();
  const headingId = useId();
  const isAllDone = steps.every(({ isDone }) => isDone);

  const isOffered =
    !tourSeen && steps.some(({ isDone }) => isDone === false);
  if (!isTourOpen && !isOffered) return null;

  return (
    <Dialog>
      <section
        aria-labelledby={headingId}
        className="mt-6 grid gap-3 rounded-xl border bg-card p-4 text-sm"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h2 id={headingId} className="font-semibold">
              {isAllDone ? 'You’re all set' : 'Set up your forecast'}
            </h2>
            {!isTourOpen && (
              <p className="text-muted-foreground">
                See when your savings could cover your living costs, in{' '}
                {steps.length} short steps.
              </p>
            )}
          </div>
          {!isTourOpen && (
            <Button size="sm" onClick={() => dispatch({ type: 'open-tour' })}>
              Show steps
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dispatch({ type: 'finish-tour' })}
          >
            {isAllDone ? 'Done' : isTourOpen ? 'Hide' : 'No thanks'}
          </Button>
        </div>
        {isTourOpen && (
          <ol className="grid gap-3">
            {steps.map((step) => (
              <StepRow key={step.name} {...step} />
            ))}
          </ol>
        )}
      </section>
      <ProfileContent />
    </Dialog>
  );
};
