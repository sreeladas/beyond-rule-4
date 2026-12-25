import type { Month } from '../engine/month';
import { EXPECTED, type ReturnModel } from '../engine/returns';
import { simulate } from '../engine/simulate';
import type { EngineEvent, EngineInput } from '../engine/types';
import { HORIZON_MONTHS } from './fi';
import { fiMonth } from './milestones';

export interface MonthRange {
  earliest: Month | null;
  expected: Month | null;
  latest: Month | null;
}

export interface AmountRange {
  low: number;
  high: number;
}

export interface DelayRange {
  least: number | null;
  expected: number | null;
  most: number | null;
}

const fiMonths = (
  input: EngineInput,
  model: ReturnModel,
): { label: string; month: Month | null }[] => {
  const plan = { ...input, months: HORIZON_MONTHS };
  return model.paths(HORIZON_MONTHS).map((path) => ({
    label: path.label,
    month: fiMonth(simulate(plan, path), plan),
  }));
};

const spread = (values: { label: string; value: number | null }[]) => {
  const reached = values.flatMap(({ value }) =>
    value === null ? [] : [value],
  );
  return {
    lowest: reached.length > 0 ? Math.min(...reached) : null,
    expected: values.find(({ label }) => label === EXPECTED)?.value ?? null,
    highest:
      reached.length === values.length && reached.length > 0
        ? Math.max(...reached)
        : null,
  };
};

export const fiRange = (input: EngineInput, model: ReturnModel): MonthRange => {
  const { lowest, expected, highest } = spread(
    fiMonths(input, model).map(({ label, month }) => ({ label, value: month })),
  );
  return { earliest: lowest, expected, latest: highest };
};

export const netWorthRangeByMonth = (
  input: EngineInput,
  model: ReturnModel,
): AmountRange[] => {
  const plan = { ...input, months: HORIZON_MONTHS };
  const [first, ...others] = model
    .paths(HORIZON_MONTHS)
    .map((path) => simulate(plan, path).rows);
  return first!.map(({ total }, i) => {
    const totals = [total, ...others.map((rows) => rows[i]!.total)];
    return { low: Math.min(...totals), high: Math.max(...totals) };
  });
};

export const monthsFiIsDelayedBy = (
  input: EngineInput,
  events: EngineEvent[],
  model: ReturnModel,
): DelayRange | null => {
  const before = fiMonths(input, model);
  const after = fiMonths(
    { ...input, events: [...input.events, ...events] },
    model,
  );
  const delays = before.flatMap(({ label, month }, i) => {
    const later = after[i]!.month;
    return month === null
      ? []
      : [{ label, value: later === null ? null : later - month }];
  });
  if (delays.length === 0) {
    return null;
  }
  const { lowest, expected, highest } = spread(delays);
  return { least: lowest, expected, most: highest };
};
