import { CalculateInput } from '../models/calculate-input.model';
import { Forecast, MonthlyForecast } from '../models/forecast.model';
import { cloneInput } from '../models/scenario-event';
import { monthsBetween } from '../utilities/date-utility';

export interface Milestone {
  date: Date | null;
  netWorth: number | null;
}

export interface ScenarioMilestones {
  fi: Milestone;
  coastPlusFive: Milestone;
  coast: Milestone;
  coastMinusFive: Milestone;
}

const EMPTY: Milestone = { date: null, netWorth: null };

// The DURABLE achievement point: the first month from which `predicate` holds
// for every remaining month of the forecast, i.e. the start of the final
// uninterrupted run. A plain "first month it's ever true" is wrong for scenarios
// that move principal out later — a house down payment (or the reduced
// contributions that follow it) can push net worth back below the FI number
// after an earlier crossing, and that earlier crossing is not real independence.
// Walking backwards from the horizon finds the crossing that actually sticks.
// For a monotonic baseline (no withdrawals) the final run starts at the first
// crossing, so this is identical to the old behavior; it only diverges when a
// later event reverses a crossing — exactly the case the old code masked.
export function lastSustained(
  forecast: Forecast,
  predicate: (f: MonthlyForecast) => boolean
): MonthlyForecast | undefined {
  const months = forecast?.monthlyForecasts;
  if (!months || months.length === 0) {
    return undefined;
  }
  let result: MonthlyForecast | undefined;
  for (let i = months.length - 1; i >= 0; i--) {
    if (!predicate(months[i])) {
      break;
    }
    result = months[i];
  }
  return result;
}

function sustainedMilestone(
  forecast: Forecast,
  predicate: (f: MonthlyForecast) => boolean
): Milestone {
  const found = lastSustained(forecast, predicate);
  return found ? { date: found.date, netWorth: found.netWorth } : EMPTY;
}

/**
 * Extracts the FI date + the three Coast FIRE achievement points from a built
 * forecast, each as { date, netWorth }. Mirrors the per-month flags the forecast
 * already computes (so it matches the fire-dashboard achievement dates exactly).
 * The forecast must have been built from the scenario's own CalculateInput, so
 * `fireAchieved` / `coastFireAchieved` are relative to that scenario.
 *
 * Each milestone is the DURABLE crossing (see `lastSustained`): a scenario that
 * withdraws principal later — e.g. a house purchase — must not report a milestone
 * date that a subsequent outflow undoes.
 */
export function extractMilestones(forecast: Forecast): ScenarioMilestones {
  return {
    fi: sustainedMilestone(forecast, (f) => f.fireAchieved),
    coastPlusFive: sustainedMilestone(
      forecast,
      (f) => f.netWorth >= f.coastFirePlusFive
    ),
    coast: sustainedMilestone(forecast, (f) => f.coastFireAchieved),
    coastMinusFive: sustainedMilestone(
      forecast,
      (f) => f.netWorth >= f.coastFireMinusFive
    ),
  };
}

// The forecast keeps stepping until 2x FI, so a real crossing lands strictly
// before the final simulated month; one on that month only touched the horizon.
export const isSustained = (fi: Milestone, forecast: Forecast): boolean => {
  if (!fi.date) {
    return false;
  }
  const months = forecast.monthlyForecasts;
  const last = months?.[months.length - 1];
  return !last?.date || fi.date.getTime() < last.date.getTime();
};

export interface ExtraSpendingImpact {
  monthlyAmount: number;
  percent?: number;
  fiDate: Date | null;
  delayMonths: number | null;
}

const EXTRA_MONTHLY_AMOUNTS = [250, 500, 1000];
const EXTRA_EXPENSE_PERCENTS = [0.05, 0.1, 0.2];

// Extra spending raises the FI number; saving is unchanged.
export const extraSpendingImpacts = (
  input: CalculateInput,
  baseline: Forecast
): ExtraSpendingImpact[] => {
  const baselineFi = extractMilestones(baseline).fi;
  if (!isSustained(baselineFi, baseline)) {
    return [];
  }
  const impactOf = (monthlyAmount: number, percent?: number) => {
    const scenario = cloneInput(input);
    scenario.fiOnlyAnnualExpenses = monthlyAmount * 12;
    scenario.roundAll();
    const forecast = new Forecast(scenario);
    const fi = extractMilestones(forecast).fi;
    const sustained = isSustained(fi, forecast);
    return {
      monthlyAmount,
      percent,
      fiDate: sustained ? fi.date : null,
      delayMonths: sustained ? monthsBetween(baselineFi.date, fi.date) : null,
    };
  };
  return [
    ...EXTRA_MONTHLY_AMOUNTS.map((amount) => impactOf(amount)),
    ...EXTRA_EXPENSE_PERCENTS.map((percent) =>
      impactOf((input.annualExpenses * percent) / 12, percent)
    ),
  ];
};

// Bisection over the real forecast, so contribution growth, inflation erosion,
// dated adjustments and net-worth events are all honored. null = unreachable.
export function requiredMonthlyContribution(
  input: CalculateInput,
  milestone: keyof ScenarioMilestones,
  targetDate: Date
): number | null {
  const meetsTarget = (monthlyContribution: number): boolean => {
    const scenario = cloneInput(input);
    scenario.monthlyContribution = monthlyContribution;
    const date = extractMilestones(new Forecast(scenario))[milestone].date;
    return !!date && date <= targetDate;
  };

  if (meetsTarget(0)) {
    return 0;
  }
  let low = 0;
  let high = input.fiNumber / 12;
  if (!meetsTarget(high)) {
    return null;
  }
  while (high - low > 1) {
    const mid = (low + high) / 2;
    if (meetsTarget(mid)) {
      high = mid;
    } else {
      low = mid;
    }
  }
  return Math.ceil(high);
}

export function formatMonthYear(date: Date | null): string | null {
  if (!date) {
    return null;
  }
  return date.toLocaleString('en-us', { month: 'long', year: 'numeric' });
}
