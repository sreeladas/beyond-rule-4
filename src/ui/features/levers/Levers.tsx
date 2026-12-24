import { useId } from 'react';
import type { TriedAmounts } from '../../../results/tryAmounts';
import type { GoalId } from '../../../results/goals';
import { Button } from '../../components/ui/button';
import { formatDuration, formatReachedMonth } from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { usePlan, type Forecast } from '../../state/usePlan';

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
  const { actualAmounts, triedAmounts, currency, dispatch } = usePlan();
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

const monthReached = ({ progress }: Forecast, id: GoalId) =>
  progress.goals.find((goal) => goal.id === id)?.month;

const differenceText = (months: number) =>
  months === 0
    ? 'No change'
    : `${formatDuration(Math.abs(months))} ${months < 0 ? 'sooner' : 'later'}`;

const Result = ({ id, label }: { id: GoalId; label: string }) => {
  const { forecast, actualForecast } = usePlan();
  const month = monthReached(forecast!, id);
  const actualMonth = monthReached(actualForecast!, id);
  if (month === undefined) return null;

  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{formatReachedMonth(month)}</dd>
      {month !== null && typeof actualMonth === 'number' && (
        <dd className="text-muted-foreground">
          {differenceText(month - actualMonth)}
        </dd>
      )}
    </div>
  );
};

export const Levers = () => {
  const { forecast, triedAmounts, dispatch } = usePlan();
  const headingId = useId();
  if (!forecast) return null;

  const isTrying = Object.keys(triedAmounts).length > 0;
  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 grid content-start gap-4 rounded-xl border bg-card p-4 text-sm lg:mt-8"
    >
      <div className="flex h-7 items-center justify-between gap-2">
        <h2 id={headingId} className="font-semibold">
          What if?
        </h2>
        {isTrying && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch({ type: 'stop-trying-amounts' })}
          >
            Reset
          </Button>
        )}
      </div>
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
    </section>
  );
};
