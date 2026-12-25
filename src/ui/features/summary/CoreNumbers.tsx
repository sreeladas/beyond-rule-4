import { CircleCheckIcon } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { MINOR_MONTHLY_DIFFERENCE } from '../../../plan/categoryOverrides';
import type { Goal, GoalId } from '../../../results/goals';
import type { MinimumContribution } from '../../../results/minimumContribution';
import { ForecastSlot } from '../../components/ForecastSlot';
import { Button } from '../../components/ui/button';
import { Dialog, DialogTrigger } from '../../components/ui/dialog';
import {
  HoverOrTapTooltip,
  TooltipProvider,
} from '../../components/ui/tooltip';
import { formatAges } from '../../format/ages';
import { formatMonth, formatReachedMonth } from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { usePlan } from '../../state/usePlan';
import { ProfileContent } from '../profile/ProfileDialog';

const LOOKS: Record<GoalId, { name: string; color: string }> = {
  'coast-five-years-later': {
    name: 'Coast FI, 5 years later',
    color: 'bg-[hsl(140_54%_33%)]',
  },
  coast: { name: 'Coast FI', color: 'bg-[hsl(140_64%_43%)]' },
  'coast-five-years-earlier': {
    name: 'Coast FI, 5 years earlier',
    color: 'bg-[hsl(140_74%_53%)]',
  },
  fi: { name: 'FI', color: 'bg-foreground' },
};

const percent = (share: number) => `${Math.floor(share * 100)}%`;

const reachedText = ({ id, month, retirementMonth }: Goal) => {
  if (id === 'fi') return formatReachedMonth(month);
  return month === null
    ? `Not in time to retire in ${formatMonth(retirementMonth!)}`
    : formatMonth(month);
};

const contributionText = (needed: MinimumContribution, currency: string) => {
  if (needed === 'date-passed') return 'Date has passed';
  if (needed === 'out-of-reach') return 'Out of reach';
  if (needed === 0) return 'None';
  return formatWholeMoney(needed, currency);
};

const GoalDetails = ({ goal }: { goal: Goal }) => {
  const { forecast, currency } = usePlan();
  const contribution = useMemo(
    () => forecast!.contributionNeeded(goal),
    [forecast, goal],
  );
  const ages = goal.month === null ? [] : forecast!.agesIn(goal.month);
  return (
    <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-1">
      <dt>Needed today</dt>
      <dd className="font-medium">
        {formatWholeMoney(goal.neededToday, currency)}
      </dd>
      <dt>Reached</dt>
      <dd className="font-medium">
        {reachedText(goal)}
        {ages.length > 0 && (
          <div className="font-normal opacity-75">{formatAges(ages)}</div>
        )}
      </dd>
      {contribution && (
        <>
          <dt>Target retirement</dt>
          <dd className="font-medium">
            {formatMonth(contribution.retirementMonth)}
          </dd>
          <dt>Contribution required</dt>
          <dd className="font-medium">
            {contributionText(contribution.needed, currency)}
          </dd>
        </>
      )}
    </dl>
  );
};

const Pace = ({ isOnTrack }: { isOnTrack: boolean }) => (
  <span className="flex items-center gap-1">
    {isOnTrack && (
      <CircleCheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
    )}
    {isOnTrack ? 'On track' : 'Behind'}
  </span>
);

// Retiring 5 years early is a stretch, so being behind on it is expected.
const showsPace = ({ id, isOnTrack }: Goal) =>
  isOnTrack || (isOnTrack === false && id !== 'coast-five-years-earlier');

const GoalScale = () => {
  const { forecast, currency } = usePlan();
  const [hoveredId, setHoveredId] = useState<GoalId>();
  const [clickedId, setClickedId] = useState<GoalId>();
  const isTouch = useRef(false);
  const activeId = hoveredId ?? clickedId;
  const { goals, netWorth, netWorthShareOfFi } = forecast!.progress;
  const highlight = (id: GoalId) => (open: boolean) =>
    setHoveredId((current) =>
      open ? id : current === id ? undefined : current,
    );

  return (
    <>
      <div className="relative">
        <HoverOrTapTooltip
          content={`Net worth today: ${formatWholeMoney(netWorth, currency)}`}
        >
          <button
            type="button"
            aria-label={`Net worth, ${percent(netWorthShareOfFi)} of FI`}
            className="block h-6 w-full overflow-hidden rounded-md bg-muted"
          >
            <span
              className="block h-full bg-chart-3"
              style={{ width: `${netWorthShareOfFi * 100}%` }}
            />
          </button>
        </HoverOrTapTooltip>
        {goals.map((goal) => (
          <HoverOrTapTooltip
            key={goal.id}
            content={<GoalDetails goal={goal} />}
            onOpenChange={highlight(goal.id)}
          >
            <span
              aria-hidden
              className="absolute -inset-y-1 flex w-3 -translate-x-1/2 justify-center"
              style={{ left: `${goal.shareOfFi * 100}%` }}
            >
              <span
                className={`h-full rounded-full ${LOOKS[goal.id].color} ${activeId === goal.id ? 'w-1.5' : 'w-1'} ${activeId && activeId !== goal.id ? 'opacity-25' : ''}`}
              />
            </span>
          </HoverOrTapTooltip>
        ))}
      </div>
      <ul className="-mx-2 grid grid-cols-2 gap-y-1 xl:grid-cols-4">
        {goals.map((goal) => (
          <li key={goal.id}>
            <HoverOrTapTooltip
              content={<GoalDetails goal={goal} />}
              side="bottom"
              onOpenChange={highlight(goal.id)}
            >
              <button
                type="button"
                aria-pressed={clickedId === goal.id}
                onPointerDown={({ pointerType }) => {
                  isTouch.current = pointerType === 'touch';
                }}
                onClick={() => {
                  if (isTouch.current) return;
                  setClickedId(clickedId === goal.id ? undefined : goal.id);
                }}
                className={`grid h-full w-full cursor-pointer content-start rounded-md px-2 py-1 text-left ${activeId === goal.id ? 'bg-muted' : ''}`}
              >
                <span className="flex gap-2 text-muted-foreground">
                  <span
                    className={`my-0.5 w-1 shrink-0 rounded-full ${LOOKS[goal.id].color}`}
                  />
                  {LOOKS[goal.id].name}
                </span>
                <span className="flex flex-wrap gap-x-3 pl-3">
                  <span className="font-medium">
                    {percent(goal.shareReached)}
                  </span>
                  {showsPace(goal) && <Pace isOnTrack={!!goal.isOnTrack} />}
                </span>
              </button>
            </HoverOrTapTooltip>
          </li>
        ))}
      </ul>
    </>
  );
};

const OverriddenCategories = () => {
  const { forecast, currency } = usePlan();
  const { largestShortfallFirst, miscellaneous } = forecast!.categoryOverrides;
  const rows = [
    ...largestShortfallFirst,
    ...(miscellaneous
      ? [
          {
            ...miscellaneous,
            id: 'miscellaneous',
            name: `Miscellaneous (${miscellaneous.count})`,
          },
        ]
      : []),
  ];
  const count = largestShortfallFirst.length + (miscellaneous?.count ?? 0);
  if (count === 0) return null;

  return (
    <HoverOrTapTooltip
      side="bottom"
      content={
        <table>
          <caption className="caption-bottom pt-2 text-left">
            Categories within{' '}
            {formatWholeMoney(MINOR_MONTHLY_DIFFERENCE, currency)}/mo of their
            average are{' '}
            {miscellaneous ? 'combined as Miscellaneous' : 'not listed'}.
          </caption>
          <thead>
            <tr>
              <th className="text-left font-medium">Monthly</th>
              <th className="pl-3 text-right font-medium">Note</th>
              <th className="pl-3 text-right font-medium">Average</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, name, monthlyAmount, averageSpent }) => (
              <tr key={id}>
                <th className="text-left font-normal">{name}</th>
                <td className="pl-3 text-right tabular-nums">
                  {formatWholeMoney(monthlyAmount, currency)}
                </td>
                <td className="pl-3 text-right tabular-nums">
                  {formatWholeMoney(averageSpent, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <button
        type="button"
        className="text-left text-muted-foreground underline decoration-dotted underline-offset-4"
      >
        {count}{' '}
        {count === 1 ? 'category' : 'categories'} overridden by
        notes
      </button>
    </HoverOrTapTooltip>
  );
};

const ProgressToFi = () => {
  const { forecast, currency, settings } = usePlan();
  const headingId = useId();
  const { needsRetirementDate, spending, monthlyContribution } = forecast!;
  return (
    <Dialog>
      <TooltipProvider>
        <section
          aria-labelledby={headingId}
          className="mt-8 grid gap-4 text-sm"
        >
          <div>
            <h2 id={headingId} className="text-xl font-semibold">
              Progress to FI
            </h2>
            <p className="text-muted-foreground">
              Yearly spending: {formatWholeMoney(spending.now, currency)}
              {spending.afterPlanChanges !== spending.now &&
                `, ${formatWholeMoney(spending.afterPlanChanges, currency)} after plan changes`}
              {settings.spendingBufferPercent > 0 &&
                `, plus ${settings.spendingBufferPercent}% buffer`}
              . Monthly contribution:{' '}
              {formatWholeMoney(monthlyContribution, currency)}
            </p>
            <OverriddenCategories />
          </div>
          <GoalScale />
          {needsRetirementDate && (
            <div className="flex flex-wrap items-center gap-3">
              <DialogTrigger asChild>
                <Button variant="outline">Add a retirement date</Button>
              </DialogTrigger>
              <p className="text-muted-foreground">
                See when you could stop saving and still retire on time.
              </p>
            </div>
          )}
        </section>
      </TooltipProvider>
      <ProfileContent />
    </Dialog>
  );
};

export const CoreNumbers = () => (
  <ForecastSlot placeholderClassName="mt-8 h-64 xl:h-44">
    <ProgressToFi />
  </ForecastSlot>
);
