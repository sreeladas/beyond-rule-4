import { useId } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import type { NetWorthPoint } from '../../../results/netWorth';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '../../components/ui/chart';
import { formatMonth, formatYear } from '../../format/dates';
import { formatShortMoney, formatWholeMoney } from '../../format/money';
import { usePlan } from '../../state/usePlan';

const LINES = [
  {
    key: 'netWorth',
    label: 'Net worth',
    nowLabel: 'Net worth now',
    color: 'var(--chart-3)',
    width: 2,
  },
  {
    key: 'fi',
    label: 'FI',
    nowLabel: 'FI number now',
    color: 'var(--foreground)',
    width: 1.5,
    dashes: '6 4',
  },
  {
    key: 'coast',
    label: 'Coast FI',
    nowLabel: 'Coast FI number now',
    color: 'var(--muted-foreground)',
    width: 1.5,
    dashes: '2 3',
  },
] as const satisfies {
  key: keyof NetWorthPoint;
  label: string;
  nowLabel: string;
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
  const headingId = useId();
  if (!forecast) return null;

  const { netWorth } = forecast;
  const [now] = netWorth;
  const lines = LINES.filter(({ key }) => now?.[key] !== undefined);

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <h2 id={headingId} className="text-xl font-semibold">
        Net worth
      </h2>
      <p className="text-sm text-muted-foreground">In today’s dollars</p>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        {lines.map((line) => (
          <div key={line.key}>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <LineKey line={line} />
              {line.nowLabel}
            </dt>
            <dd className="text-lg font-semibold">
              {formatWholeMoney(now![line.key]!, currency)}
            </dd>
          </div>
        ))}
      </dl>
      <ChartContainer
        config={{}}
        className="mt-4 aspect-auto h-80 w-full"
      >
        <LineChart data={netWorth} margin={{ top: 8, right: 16, left: 8 }}>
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
            content={
              <ChartTooltipContent
                labelFormatter={(_, [point]) =>
                  formatMonth(point?.payload.month)
                }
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
          {lines.map((line) => (
            <Line
              key={line.key}
              dataKey={line.key}
              stroke={line.color}
              strokeWidth={line.width}
              strokeDasharray={'dashes' in line ? line.dashes : undefined}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </section>
  );
};
