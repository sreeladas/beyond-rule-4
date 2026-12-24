import { useId, useState } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type { PersonAge } from '../../../results/ages';
import type { NetWorthPoint } from '../../../results/netWorth';
import { Button } from '../../components/ui/button';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '../../components/ui/chart';
import { formatMonth, formatYear } from '../../format/dates';
import { formatShortMoney, formatWholeMoney } from '../../format/money';
import { usePlan } from '../../state/usePlan';

const LINES = [
  { key: 'netWorth', label: 'Net worth', color: 'var(--chart-3)', width: 2 },
  {
    key: 'contributions',
    label: 'Contributions',
    color: 'hsl(349 70% 55%)',
    width: 1.5,
  },
  {
    key: 'returns',
    label: 'Returns',
    color: 'hsl(40 90% 42%)',
    width: 1.5,
  },
  {
    key: 'fi',
    label: 'FI',
    color: 'var(--foreground)',
    width: 1.5,
    dashes: '6 4',
  },
  {
    key: 'coastFiveYearsEarlier',
    label: 'Coast FI, 5 years earlier',
    color: 'hsl(140 74% 53%)',
    width: 1.5,
    dashes: '2 3',
  },
  {
    key: 'coast',
    label: 'Coast FI',
    color: 'hsl(140 64% 43%)',
    width: 1.5,
    dashes: '2 3',
  },
  {
    key: 'coastFiveYearsLater',
    label: 'Coast FI, 5 years later',
    color: 'hsl(140 54% 33%)',
    width: 1.5,
    dashes: '2 3',
  },
  {
    key: 'yearsAtCoast',
    label: 'Years at Coast',
    color: 'hsl(270 70% 65%)',
    width: 2,
  },
] as const satisfies {
  key: keyof NetWorthPoint;
  label: string;
  color: string;
  width: number;
  dashes?: string;
}[];

type ChartLine = (typeof LINES)[number];

const LineKey = ({ line }: { line: ChartLine }) => (
  <span className="flex items-center">
    <svg width="20" height="4" aria-hidden>
      <line
        x2="20"
        y1="2"
        y2="2"
        stroke={line.color}
        strokeWidth={line.width}
        strokeDasharray={'dashes' in line ? line.dashes : undefined}
      />
    </svg>
  </span>
);

const CHART_CONFIG = Object.fromEntries(
  LINES.map(({ key, label }) => [key, { label }]),
);

const SHOWN_AT_FIRST: ChartLine['key'][] = ['netWorth', 'fi', 'coast'];

const agesText = (ages: PersonAge[]) =>
  ages
    .map(({ name, age }) => (name ? `${name} is ${age}` : `Age ${age}`))
    .join(', ');

// About a fingertip on a phone.
const SAME_SPOT_SHARE = 0.05;

const MOST_YEAR_TICKS = 9;

const yearTicks = (points: NetWorthPoint[]) => {
  const years = points.length / 12;
  const step =
    [1, 2, 5].find((size) => years / size <= MOST_YEAR_TICKS) ?? 10;
  return points
    .map(({ month }) => month)
    .filter((month) => month % (12 * step) === 0);
};

export const NetWorthChart = () => {
  const { forecast, currency } = usePlan();
  const [shownKeys, setShownKeys] = useState(SHOWN_AT_FIRST);
  const [pinnedIndex, setPinnedIndex] = useState<number>();
  const headingId = useId();
  if (!forecast) return null;

  const netWorth = shownKeys.includes('yearsAtCoast')
    ? forecast.netWorth.untilYearsAtCoastEnd
    : forecast.netWorth.untilAfterFi;
  const available = LINES.filter(
    ({ key }) => netWorth[0]?.[key] !== undefined,
  );
  const isShown = ({ key }: ChartLine) => shownKeys.includes(key);
  const toggle = ({ key }: ChartLine) =>
    setShownKeys((keys) =>
      keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
    );

  return (
    <section aria-labelledby={headingId} className="mt-8 min-w-0">
      <h2 id={headingId} className="text-xl font-semibold">
        Net worth
      </h2>
      <p className="text-sm text-muted-foreground">
        In today’s dollars
        {shownKeys.includes('contributions') &&
          '. Contributions include what you have now'}
        {shownKeys.includes('yearsAtCoast') &&
          '. Years at Coast is what you have now growing until FI, with nothing added or withdrawn'}
      </p>
      <ChartContainer
        config={CHART_CONFIG}
        className="mt-4 aspect-auto h-80 w-full"
      >
        <LineChart
          data={netWorth}
          margin={{ top: 8, right: 16, left: 8 }}
          // A tap clicks before a throttled mousemove has set the month.
          throttledEvents={['touchmove']}
          onClick={({ activeTooltipIndex }) => {
            if (activeTooltipIndex == null) return;
            const index = Number(activeTooltipIndex);
            const isSameSpot =
              pinnedIndex !== undefined &&
              Math.abs(index - pinnedIndex) <=
                netWorth.length * SAME_SPOT_SHARE;
            setPinnedIndex(isSameSpot ? undefined : index);
          }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            type="number"
            domain={['dataMin', 'dataMax']}
            ticks={yearTicks(netWorth)}
            tickFormatter={formatYear}
            tickLine={false}
          />
          <YAxis
            width="auto"
            tickFormatter={(amount: number) =>
              formatShortMoney(amount, currency)
            }
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            isAnimationActive={false}
            trigger={pinnedIndex === undefined ? 'hover' : 'click'}
            content={
              <ChartTooltipContent
                labelFormatter={(_, [point]) => {
                  const month = point?.payload.month;
                  const ages = forecast.agesIn(month);
                  return (
                    <>
                      {formatMonth(month)}
                      {ages.length > 0 && (
                        <div className="font-normal text-muted-foreground">
                          {agesText(ages)}
                        </div>
                      )}
                    </>
                  );
                }}
                formatter={(amount, _, { dataKey }) => {
                  const line = LINES.find(({ key }) => key === dataKey)!;
                  return (
                    <>
                      <LineKey line={line} />
                      <span className="mr-auto text-muted-foreground">
                        {line.label}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatWholeMoney(Number(amount), currency)}
                      </span>
                    </>
                  );
                }}
              />
            }
          />
          {available.map((line) => (
            <Line
              key={line.key}
              dataKey={line.key}
              hide={!isShown(line)}
              stroke={line.color}
              strokeWidth={line.width}
              strokeDasharray={'dashes' in line ? line.dashes : undefined}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ChartContainer>
      <div
        role="group"
        aria-label="Lines on the chart"
        className="mt-1 flex flex-wrap justify-center gap-1"
      >
        {available.map((line) => (
          <Button
            key={line.key}
            variant="ghost"
            size="xs"
            aria-pressed={isShown(line)}
            className={`[&_svg]:h-1! [&_svg]:w-5! ${isShown(line) ? '' : 'text-muted-foreground [&_svg]:opacity-40'}`}
            onClick={() => toggle(line)}
          >
            <LineKey line={line} />
            {line.label}
          </Button>
        ))}
      </div>
    </section>
  );
};
