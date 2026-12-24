import type { Month } from '../engine/month';
import type { EngineInput, MonthRow, Simulation } from '../engine/types';
import { afterTaxFiTarget } from './fi';

export const lastEventIndex = (input: EngineInput): number =>
  input.events.reduce((last, e) => {
    const end = e.kind === 'monthly' ? (e.endsBefore ?? e.month) : e.month;
    return Math.max(last, end - input.startMonth);
  }, 0);

export const firstRowReachedAndKeptThroughLastEvent = (
  { rows }: Simulation,
  input: EngineInput,
  isReached: (row: MonthRow, index: number) => boolean,
): MonthRow | null => {
  const lastEventRow = Math.min(lastEventIndex(input), rows.length - 1);
  if (!isReached(rows[lastEventRow]!, lastEventRow)) {
    return rows.find((row, i) => i > lastEventRow && isReached(row, i)) ?? null;
  }
  let first = lastEventRow;
  while (first > 0 && isReached(rows[first - 1]!, first - 1)) {
    first--;
  }
  return rows[first]!;
};

export const fiMonth = (
  simulation: Simulation,
  input: EngineInput,
  target = afterTaxFiTarget(input),
): Month | null =>
  firstRowReachedAndKeptThroughLastEvent(
    simulation,
    input,
    (row) => row.afterTax >= target,
  )?.month ?? null;

export const principalByRow = ({ rows }: Simulation): number[] => {
  let principal = rows[0]!.total;
  return rows.map((row, i) => {
    if (i > 0) {
      principal += row.accounts.reduce(
        (sum, a) => sum + a.deposited - a.withdrawnBeforeTax,
        0,
      );
    }
    return principal;
  });
};
