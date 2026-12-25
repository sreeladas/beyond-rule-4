import { ChevronDownIcon } from 'lucide-react';
import { useId, useState } from 'react';
import type { GoalId } from '../../../results/goals';
import { triedGoalDate, type TriedAmounts } from '../../../results/tryAmounts';
import { ForecastSlot } from '../../components/ForecastSlot';
import { Button } from '../../components/ui/button';
import { formatDuration, formatReachedMonth } from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { matchesMedia, PHONE_WIDTH } from '../../lib/mediaQuery';
import { usePlan, useTriedAmounts } from '../../state/usePlan';

const LEVERS = [
  { key: 'netWorth', label: 'Net worth today', lowestMax: 100_000 },
  {
    key: 'monthlyContribution',
    label: 'Monthly contribution',
    lowestMax: 2_000,
  },
] as const satisfies {
  key: keyof TriedAmounts;
  label: string;
  lowestMax: number;
}[];

const RESULTS: { id: GoalId; label: string }[] = [
  { id: 'fi', label: 'FI' },
  { id: 'coast', label: 'Coast FI' },
];

const sliderRange = (actual: number, lowestMax: number) => {
  const atLeast = Math.max(actual * 2, lowestMax);
  const step = 10 ** (Math.floor(Math.log10(atLeast)) - 2);
  return { min: 0, max: Math.ceil(atLeast / step) * step, step };
};

const Lever = ({ lever }: { lever: (typeof LEVERS)[number] }) => {
  const { actualAmounts, currency, dispatch } = usePlan();
  const triedAmounts = useTriedAmounts();
  const id = useId();
  const { key, label, lowestMax } = lever;
  const actual = actualAmounts![key];
  const amount = triedAmounts[key] ?? actual;
  const amountText = formatWholeMoney(amount, currency);

  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap justify-between gap-x-2">
        <label htmlFor={id}>{label}</label>
        <span className="font-medium tabular-nums">{amountText}</span>
      </div>
      <input
        id={id}
        type="range"
        className="h-6 w-full cursor-pointer accent-primary"
        {...sliderRange(actual, lowestMax)}
        value={amount}
        aria-valuetext={amountText}
        onChange={({ target }) =>
          dispatch({
            type: 'try-amounts',
            amounts: { [key]: target.valueAsNumber },
          })
        }
      />
    </div>
  );
};

const differenceText = (months: number) =>
  months === 0
    ? 'No change'
    : `${formatDuration(Math.abs(months))} ${months < 0 ? 'sooner' : 'later'}`;

const Result = ({ id, label }: { id: GoalId; label: string }) => {
  const { forecast, actualForecast } = usePlan();
  const date = triedGoalDate(forecast!.progress, actualForecast!.progress, id);
  if (!date) return null;

  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{formatReachedMonth(date.month)}</dd>
      {date.monthsLater !== undefined && (
        <dd className="text-muted-foreground">
          {differenceText(date.monthsLater)}
        </dd>
      )}
    </div>
  );
};

interface WhatIfProps {
  isOpen: boolean;
  onToggle: () => void;
}

const WhatIf = ({ isOpen, onToggle }: WhatIfProps) => {
  const { dispatch } = usePlan();
  const triedAmounts = useTriedAmounts();
  const headingId = useId();
  const contentId = useId();
  const isTrying = Object.keys(triedAmounts).length > 0;
  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 grid content-start gap-4 rounded-xl border bg-card p-4 text-sm lg:mt-8"
    >
      <div className="relative">
        <h2 id={headingId} className="font-semibold">
          <button
            type="button"
            className="flex h-7 w-full items-center justify-between"
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={onToggle}
          >
            What if?
            <ChevronDownIcon
              className={`size-5 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </h2>
        {isTrying && (
          <Button
            variant="outline"
            size="sm"
            className="absolute top-0 right-8"
            onClick={() => dispatch({ type: 'stop-trying-amounts' })}
          >
            Reset
          </Button>
        )}
      </div>
      <div id={contentId} hidden={!isOpen} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {LEVERS.map((lever) => (
            <Lever key={lever.key} lever={lever} />
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {RESULTS.map((result) => (
            <Result key={result.id} {...result} />
          ))}
        </dl>
      </div>
    </section>
  );
};

export const Levers = () => {
  const [isOpen, setIsOpen] = useState(() => !matchesMedia(PHONE_WIDTH));
  return (
    <ForecastSlot
      placeholderClassName={`mt-4 lg:mt-8 ${isOpen ? 'h-80 lg:h-66' : 'h-15.5'}`}
    >
      <WhatIf isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
    </ForecastSlot>
  );
};
