import { DiffIcon, LayersIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import type { EngineEvent } from '../../../engine/types';
import type { NetWorthPoint } from '../../../results/netWorth';
import { Button } from '../../components/ui/button';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '../../components/ui/chart';
import { formatAges } from '../../format/ages';
import { formatMonth, formatYear } from '../../format/dates';
import { formatShortMoney, formatWholeMoney } from '../../format/money';
import { TAX_TYPE_LABELS } from '../../format/taxTypes';
import { usePlan } from '../../state/usePlan';
import { displayName } from '../plan-changes/amounts';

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

// Bottom of the stack first. Told apart by colour-blind readers in both themes.
const TAX_TYPES = [
  { type: 'tax-free', color: '#e76624' },
  { type: 'tax-deferred', color: '#8a74ea' },
  { type: 'taxable', color: '#e24d8b' },
] as const;

const AREA_OPACITY = 0.35;
const MARGINS_OPACITY = 0.2;

const AreaKey = ({ color }: { color: string }) => (
  <span className="flex items-center">
    <svg width="12" height="12" aria-hidden>
      <rect
        x="0.5"
        y="0.5"
        width="11"
        height="11"
        rx="2"
        fill={color}
        fillOpacity={AREA_OPACITY}
        stroke={color}
      />
    </svg>
  </span>
);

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
  [
    ...LINES.map(({ key, label }) => [key, { label }]),
    ...TAX_TYPES.map(({ type }) => [type, { label: TAX_TYPE_LABELS[type] }]),
  ],
);

const SHOWN_AT_FIRST: ChartLine['key'][] = ['netWorth', 'fi', 'coast'];

// About a fingertip on a phone.
const SAME_SPOT_SHARE = 0.05;

// A month is about a pixel wide on a phone.
const NEARBY_MONTHS = 6;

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
  const { forecast, currency, planChanges } = usePlan();
  const [shownKeys, setShownKeys] = useState(SHOWN_AT_FIRST);
  const [shading, setShading] = useState<'tax-types' | 'margins'>();
  const [pinnedIndex, setPinnedIndex] = useState<number>();
  const headingId = useId();

  const netWorth = shownKeys.includes('yearsAtCoast')
    ? forecast!.netWorth.untilYearsAtCoastEnd
    : forecast!.netWorth.untilAfterFi;
  const { upcomingEvents } = forecast!.netWorth;
  const nameOf = (event: EngineEvent) => {
    if (event.kind === 'retirement') {
      return event.owner ? `${event.owner} retires` : 'Retirement';
    }
    const change = planChanges.find(({ id }) => id === event.id);
    return change && displayName(change);
  };
  const isSplit = shading === 'tax-types';
  const hasMargins = shading === 'margins';
  const points = useMemo(() => {
    if (!hasMargins) return netWorth;
    const range = forecast!.netWorthRangeByMonth();
    return netWorth.map((point, i) => ({
      ...point,
      margins: [range[i]!.low, range[i]!.high],
    }));
  }, [hasMargins, netWorth, forecast]);
  const available = LINES.filter(
    ({ key }) => netWorth[0]?.[key] !== undefined,
  );
  const heldTypes = TAX_TYPES.filter(({ type }) =>
    netWorth.some((point) => point[type] > 0),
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
        <ComposedChart
          data={points}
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
                  const ages = forecast!.agesIn(month);
                  return (
                    <>
                      {formatMonth(month)}
                      {ages.length > 0 && (
                        <div className="font-normal text-muted-foreground">
                          {formatAges(ages)}
                        </div>
                      )}
                      {upcomingEvents
                        .filter(
                          (event) =>
                            Math.abs(event.month - month) <= NEARBY_MONTHS,
                        )
                        .map((event) => (
                          <div key={event.id} className="font-normal">
                            {formatMonth(event.month)}: {nameOf(event)}
                          </div>
                        ))}
                    </>
                  );
                }}
                formatter={(amount, _, { dataKey }) => {
                  const line = LINES.find(({ key }) => key === dataKey);
                  const area = TAX_TYPES.find(({ type }) => type === dataKey);
                  return (
                    <>
                      {line && <LineKey line={line} />}
                      {area && <AreaKey color={area.color} />}
                      <span className="mr-auto text-muted-foreground">
                        {line?.label ?? (area && TAX_TYPE_LABELS[area.type])}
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
          {upcomingEvents
            .filter(({ kind }) => kind === 'retirement')
            .map(({ id, month }) => (
              <ReferenceLine
                key={id}
                x={month}
                stroke="var(--muted-foreground)"
              />
            ))}
          {hasMargins && (
            <Area
              dataKey="margins"
              fill="var(--chart-3)"
              fillOpacity={MARGINS_OPACITY}
              stroke="none"
              activeDot={false}
              tooltipType="none"
              isAnimationActive={false}
            />
          )}
          {isSplit &&
            heldTypes.map(({ type, color }) => (
              <Area
                key={type}
                dataKey={type}
                stackId="tax-type"
                fill={color}
                fillOpacity={AREA_OPACITY}
                stroke={color}
                strokeWidth={1}
                activeDot={false}
                isAnimationActive={false}
              />
            ))}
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
        </ComposedChart>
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
        <Button
          variant="ghost"
          size="xs"
          aria-pressed={isSplit}
          className={isSplit ? '' : 'text-muted-foreground'}
          onClick={() => setShading(isSplit ? undefined : 'tax-types')}
        >
          <LayersIcon aria-hidden />
          Net worth by tax type
        </Button>
        <Button
          variant="ghost"
          size="xs"
          aria-pressed={hasMargins}
          className={hasMargins ? '' : 'text-muted-foreground'}
          onClick={() => setShading(hasMargins ? undefined : 'margins')}
        >
          <DiffIcon aria-hidden />
          Net worth margins
        </Button>
      </div>
      {isSplit && (
        <ul
          aria-label="Tax types on the chart"
          className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs"
        >
          {heldTypes.map(({ type, color }) => (
            <li key={type} className="flex gap-1.5">
              <AreaKey color={color} />
              {TAX_TYPE_LABELS[type]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
