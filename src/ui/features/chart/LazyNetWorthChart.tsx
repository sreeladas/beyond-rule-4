import { lazy } from 'react';
import { ForecastSlot } from '../../components/ForecastSlot';

const ChartUnavailable = () => (
  <p role="alert" className="mt-8 text-sm">
    Couldn’t load the chart. Reload the page to try again.
  </p>
);

// Started here rather than on first render, so it downloads alongside the budget.
const chart = import('./NetWorthChart').then(
  ({ NetWorthChart }) => ({ default: NetWorthChart }),
  () => ({ default: ChartUnavailable }),
);
const Chart = lazy(() => chart);

export const LazyNetWorthChart = () => (
  <ForecastSlot placeholderClassName="mt-8 h-112">
    <Chart />
  </ForecastSlot>
);
