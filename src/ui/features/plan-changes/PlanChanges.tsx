import { ChevronDownIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { hasStarted, partStillAhead } from '../../../plan/assemblePlan';
import type { HouseholdPerson, PlanChange } from '../../../storage/savedPlan';
import { DateField } from '@/components/DateField';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatShortMonth, todaysDate } from '@/format/dates';
import { formatMoneyChange } from '@/format/money';
import { usePlan } from '@/state/usePlan';
import { ProfileContent } from '../profile/ProfileDialog';
import { SwipeCard } from './SwipeCard';

const LAST = '9999';

// jsdom has no matchMedia.
const isPhoneWidth = () =>
  window.matchMedia?.('(width < 40rem)').matches ?? false;

const STATES = [
  { state: 'on', label: 'On' },
  { state: 'compare', label: 'Compare' },
  { state: 'off', label: 'Off' },
] as const;

type ChangeState = PlanChange['state'];

const CARD = 'grid gap-3 rounded-lg border border-l-4 px-3 py-2';

const CARD_STYLES: Record<ChangeState, string> = {
  on: 'border-l-primary bg-background',
  compare: 'border-dashed border-l-primary bg-card',
  off: 'bg-card text-muted-foreground',
};

const stateAfter = (state: ChangeState, steps = 1) => {
  const index = STATES.findIndex((s) => s.state === state);
  return STATES[(index + steps + STATES.length) % STATES.length]!;
};

const AMOUNTS = [
  {
    key: 'monthlySavingChange',
    label: 'Monthly saving',
    hint: 'Use a minus sign if you will save less.',
    unit: '/mo',
  },
  {
    key: 'annualSpendingChange',
    label: 'Yearly spending',
    hint: 'In today’s dollars. Use a minus sign if you will spend less.',
    unit: '/yr spending',
  },
  {
    key: 'oneTimeAmount',
    label: 'One-time amount',
    hint: 'Added to your savings. Use a minus sign for money you take out, such as a down payment.',
    unit: '',
  },
] as const;

type AmountKey = (typeof AMOUNTS)[number]['key'];

const displayName = ({ name }: PlanChange) => name || 'Unnamed change';

const newChange = (): PlanChange => ({
  id: `added-${Date.now()}`,
  name: '',
  startDate: '',
  monthlySavingChange: 0,
  fixedPayment: false,
  annualSpendingChange: 0,
  oneTimeAmount: 0,
  state: 'on',
});

const datesOf = ({ startDate, endDate, monthlySavingChange }: PlanChange) =>
  endDate && monthlySavingChange !== 0
    ? `${formatShortMonth(startDate)}–${endDate.slice(0, 4)}`
    : formatShortMonth(startDate);

interface AmountFieldProps {
  label: string;
  hint: string;
  amount: number;
  autoFocus: boolean;
  onChange: (amount: number) => void;
}

const AmountField = ({
  label,
  hint,
  amount,
  autoFocus,
  onChange,
}: AmountFieldProps) => {
  const [isInvalid, setIsInvalid] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      problem={isInvalid ? 'Enter a number.' : undefined}
    >
      {(input) => (
        <Input
          {...input}
          type="number"
          step="any"
          autoFocus={autoFocus}
          defaultValue={amount || ''}
          onChange={({ target }) => {
            if (!target.validity.valid) return;
            setIsInvalid(false);
            onChange(Number(target.value));
          }}
          onBlur={({ target }) => setIsInvalid(!target.validity.valid)}
        />
      )}
    </Field>
  );
};

interface EditorProps {
  change: PlanChange;
  isSaved: boolean;
  onChange: (change: PlanChange) => void;
  onRemove: () => void;
}

const Editor = ({ change, isSaved, onChange, onRemove }: EditorProps) => {
  const [typedName, setTypedName] = useState(change.name);
  const [shown, setShown] = useState<AmountKey[]>(() =>
    AMOUNTS.map(({ key }) => key).filter((key) => change[key] !== 0),
  );
  const [justAdded, setJustAdded] = useState<AmountKey>();
  const [isConfirming, setIsConfirming] = useState(false);
  const { startDate, endDate } = change;
  const endsTooEarly =
    endDate !== undefined && endDate.slice(0, 7) <= startDate.slice(0, 7);
  const notShown = AMOUNTS.filter(({ key }) => !shown.includes(key));

  const changeName = (typed: string) => {
    setTypedName(typed);
    const name = typed.trim();
    if (name || !isSaved) onChange({ ...change, name });
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 @md:grid-cols-2">
        <Field
          label="Name"
          problem={
            isSaved && typedName.trim() === '' ? 'Enter a name.' : undefined
          }
        >
          {(input) => (
            <Input
              {...input}
              autoComplete="off"
              autoFocus={!isSaved}
              value={typedName}
              onChange={({ target }) => changeName(target.value)}
            />
          )}
        </Field>
        <DateField
          label="Start date"
          isRequired
          date={startDate}
          onChange={(date) => date && onChange({ ...change, startDate: date })}
        />
      </div>
      {AMOUNTS.filter(({ key }) => shown.includes(key)).map(
        ({ key, label, hint }) => (
          <div key={key} className="grid gap-3 @md:grid-cols-2">
            <AmountField
              label={label}
              hint={hint}
              amount={change[key]}
              autoFocus={key === justAdded}
              onChange={(amount) => onChange({ ...change, [key]: amount })}
            />
            {key === 'monthlySavingChange' && (
              <>
                <DateField
                  label="End date (optional)"
                  hint="The monthly change stops from this month on."
                  problem={
                    endsTooEarly
                      ? 'Choose a later month than the start, or the monthly change never applies.'
                      : undefined
                  }
                  date={endDate}
                  onChange={(date) => onChange({ ...change, endDate: date })}
                />
                <label className="flex items-start gap-2 text-sm @md:col-span-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                    checked={change.fixedPayment}
                    onChange={({ target }) =>
                      onChange({ ...change, fixedPayment: target.checked })
                    }
                  />
                  Fixed payment that never rises with inflation, such as a
                  mortgage
                </label>
              </>
            )}
          </div>
        ),
      )}
      {notShown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Add an amount:
          {notShown.map(({ key, label }) => (
            <Button
              key={key}
              variant="outline"
              size="sm"
              onClick={() => {
                setShown([...shown, key]);
                setJustAdded(key);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      {!isSaved && (
        <p className="text-sm text-muted-foreground">
          Saves once it has a name and a start date.
        </p>
      )}
      {isSaved && isConfirming && (
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <span className="mr-auto">Remove {displayName(change)}?</span>
          <Button
            variant="outline"
            size="sm"
            autoFocus
            onClick={() => setIsConfirming(false)}
          >
            Keep
          </Button>
          <Button variant="destructive" size="sm" onClick={onRemove}>
            Yes, remove
          </Button>
        </div>
      )}
      {!isConfirming && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-end"
          onClick={() => (isSaved ? setIsConfirming(true) : onRemove())}
        >
          {isSaved ? 'Remove' : 'Cancel'}
        </Button>
      )}
    </div>
  );
};

interface SummaryLineProps {
  name: string;
  when: string;
  what?: string;
}

const SummaryLine = ({ name, when, what }: SummaryLineProps) => (
  <p className="flex flex-wrap items-baseline gap-x-3 @sm:flex-nowrap">
    <span className="grow truncate text-sm font-medium">{name}</span>
    <span className="shrink-0 text-xs text-muted-foreground">{when}</span>
    {what && <span className="shrink-0 text-xs tabular-nums">{what}</span>}
  </p>
);

const ChangeSummary = ({
  change,
  isOpen,
  onChange,
  onToggle,
}: {
  change: PlanChange;
  isOpen: boolean;
  onChange: (change: PlanChange) => void;
  onToggle: () => void;
}) => {
  const { currency } = usePlan();
  const counted = partStillAhead(change, todaysDate());
  const isIgnored = counted === undefined;
  const next = stateAfter(change.state);
  const stateLabel = stateAfter(change.state, 0).label;
  const shown = counted ?? change;
  const amounts = AMOUNTS.filter(({ key }) => shown[key] !== 0).map(
    ({ key, unit }) => `${formatMoneyChange(shown[key], currency)}${unit}`,
  );
  const summary =
    amounts.length > 1
      ? `${amounts[0]} +${amounts.length - 1} more`
      : (amounts[0] ?? 'No amount');

  return (
    <div className={`grid gap-2 ${isIgnored ? 'text-muted-foreground' : ''}`}>
      <SummaryLine
        name={displayName(change)}
        when={datesOf(change)}
        what={isIgnored ? 'Not counted' : summary}
      />
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="xs"
          className="-ml-2 text-muted-foreground sm:hidden"
          aria-label={`${displayName(change)} is ${stateLabel}. Change to ${next.label}`}
          onClick={() => onChange({ ...change, state: next.state })}
        >
          {stateLabel}
        </Button>
        <div
          role="group"
          aria-label={`Use ${displayName(change)}`}
          className="hidden gap-1 sm:flex"
        >
          {STATES.map(({ state, label }) => (
            <Button
              key={state}
              variant={change.state === state ? 'secondary' : 'ghost'}
              size="xs"
              aria-pressed={change.state === state}
              onClick={() => onChange({ ...change, state })}
            >
              {label}
            </Button>
          ))}
        </div>
        <Button
          variant="outline"
          size="xs"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Done editing' : 'Edit'} ${displayName(change)}`}
          onClick={onToggle}
        >
          {isOpen ? 'Done' : 'Edit'}
        </Button>
      </div>
    </div>
  );
};

const RetirementSummary = ({ name, date }: { name: string; date: string }) => (
  <div className="grid gap-2">
    <SummaryLine
      name={name ? `${name} retires` : 'Retirement'}
      when={formatShortMonth(date)}
    />
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">Set in Profile</span>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          aria-label={`Edit ${name || 'retirement'} in Profile`}
        >
          Edit
        </Button>
      </DialogTrigger>
    </div>
  </div>
);

const retirementRow = ({ name, retirementDate }: HouseholdPerson) =>
  retirementDate === undefined
    ? []
    : [
        {
          key: `retirement-${name}`,
          sortDate: retirementDate,
          content: (
            <div className={`${CARD} ${CARD_STYLES.on}`}>
              <RetirementSummary name={name} date={retirementDate} />
            </div>
          ),
        },
      ];

export const PlanChanges = () => {
  const { people, planChanges, dispatch } = usePlan();
  const headingId = useId();
  const contentId = useId();
  const [isCollapsed, setIsCollapsed] = useState(isPhoneWidth);
  const [draft, setDraft] = useState<PlanChange>();
  const [open, setOpen] = useState<{ id: string; sortDate: string }>();

  const replaceAll = (changes: PlanChange[]) =>
    dispatch({ type: 'replace-plan-changes', planChanges: changes });

  const updateSaved = (changed: PlanChange) =>
    replaceAll(planChanges.map((c) => (c.id === changed.id ? changed : c)));

  const updateDraft = (changed: PlanChange) => {
    if (!changed.name || !changed.startDate) {
      setDraft(changed);
      return;
    }
    setDraft(undefined);
    setOpen({ id: changed.id, sortDate: LAST });
    replaceAll([...planChanges, changed]);
  };

  const changeRow = (change: PlanChange) => {
    const isSaved = change !== draft;
    const isOpen = !isSaved || open?.id === change.id;
    const onChange = isSaved ? updateSaved : updateDraft;
    const isStarted = hasStarted(change, todaysDate());
    const isIgnored = partStillAhead(change, todaysDate()) === undefined;
    const next = stateAfter(change.state);
    const previous = stateAfter(change.state, -1);
    return {
      key: change.id,
      // An open row keeps its place, so typing a new date doesn't move it.
      sortDate: !isSaved
        ? LAST
        : open?.id === change.id
          ? open.sortDate
          : change.startDate,
      content: (
        <SwipeCard
          className={`${CARD} ${CARD_STYLES[isIgnored ? 'off' : change.state]}`}
          isSwipeable={!isOpen}
          nextLabel={next.label}
          previousLabel={previous.label}
          onNext={() => onChange({ ...change, state: next.state })}
          onPrevious={() => onChange({ ...change, state: previous.state })}
        >
          {isSaved && (
            <ChangeSummary
              change={change}
              isOpen={isOpen}
              onChange={onChange}
              onToggle={() =>
                setOpen(
                  isOpen
                    ? undefined
                    : { id: change.id, sortDate: change.startDate },
                )
              }
            />
          )}
          {isOpen && isSaved && isStarted && (
            <p className="text-sm text-muted-foreground italic">
              {isIgnored
                ? 'Already started, so it isn’t counted'
                : 'Already started, so only the monthly amount counts, until it ends'}
            </p>
          )}
          {isOpen && (
            <Editor
              change={change}
              isSaved={isSaved}
              onChange={onChange}
              onRemove={() =>
                isSaved
                  ? replaceAll(planChanges.filter((c) => c.id !== change.id))
                  : setDraft(undefined)
              }
            />
          )}
        </SwipeCard>
      ),
    };
  };

  const rows = [
    ...people.flatMap(retirementRow),
    ...planChanges.map(changeRow),
    ...(draft ? [changeRow(draft)] : []),
  ].toSorted((a, b) => a.sortDate.localeCompare(b.sortDate));

  return (
    <section
      id="plan-changes"
      aria-labelledby={headingId}
      className="mt-8 rounded-xl border bg-card"
    >
      <div
        className={`bg-muted px-4 py-3 ${isCollapsed ? 'rounded-xl' : 'rounded-t-xl border-b'}`}
      >
        <h2 id={headingId} className="text-xl font-semibold">
          <button
            type="button"
            className="flex w-full items-center justify-between"
            aria-expanded={!isCollapsed}
            aria-controls={contentId}
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            Plan changes
            <ChevronDownIcon
              className={`size-5 ${isCollapsed ? '' : 'rotate-180'}`}
            />
          </button>
        </h2>
        <p hidden={isCollapsed} className="text-sm text-muted-foreground">
          What will change your saving or spending later, such as buying a home
          or paying off a mortgage.
        </p>
      </div>
      <div id={contentId} hidden={isCollapsed} className="grid gap-3 p-3">
        {planChanges.length > 0 && (
          <p className="text-xs text-muted-foreground sm:hidden">
            Swipe left for On → Compare → Off, right to go back.
          </p>
        )}
        <Dialog>
          {rows.length > 0 && (
            <ul className="grid gap-2">
              {rows.map(({ key, content }) => (
                <li key={key} className="@container">
                  {content}
                </li>
              ))}
            </ul>
          )}
          <ProfileContent />
        </Dialog>
        {!draft && (
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => setDraft(newChange())}
          >
            Add a change
          </Button>
        )}
      </div>
    </section>
  );
};
