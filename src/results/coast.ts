import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import type { EngineInput } from '../engine/types';
import { afterTaxFiTarget, shareOfTargetNeededToCoast } from './fi';
import { firstRowReachedAndKeptThroughLastEvent } from './milestones';

export interface CoastDate {
  retirementMonth: Month;
  // Null if saving right up to retirement isn't enough.
  month: Month | null;
}

export interface CoastDates {
  asPlanned: CoastDate;
  fiveYearsEarlier?: CoastDate;
  fiveYearsLater: CoastDate;
}

const FIVE_YEARS = 60;

const coastDate = (
  input: EngineInput,
  returns: ReturnPath,
  retirementMonth: Month,
): CoastDate => {
  const simulation = simulate(input, returns);
  const target = afterTaxFiTarget(input);
  const shares = shareOfTargetNeededToCoast(
    returns,
    retirementMonth - input.startMonth,
    simulation.rows.length,
  );
  const month = firstRowReachedAndKeptThroughLastEvent(
    simulation,
    input,
    (row, i) => row.afterTax >= target * shares[i]!,
  )?.month;
  return {
    retirementMonth,
    month: month !== undefined && month <= retirementMonth ? month : null,
  };
};

export const withRetirementsMovedBy = (
  input: EngineInput,
  months: number,
): EngineInput => ({
  ...input,
  events: input.events.map((event) =>
    event.kind === 'retirement' && event.month > input.startMonth
      ? { ...event, month: event.month + months }
      : event,
  ),
});

export const coastDates = (
  input: EngineInput,
  returns: ReturnPath,
  retirementMonth: Month,
): CoastDates | undefined => {
  if (retirementMonth <= input.startMonth) return undefined;

  const ifRetiring = (monthsLater: number) =>
    coastDate(
      withRetirementsMovedBy(input, monthsLater),
      returns,
      retirementMonth + monthsLater,
    );
  return {
    asPlanned: ifRetiring(0),
    fiveYearsEarlier:
      retirementMonth - FIVE_YEARS > input.startMonth
        ? ifRetiring(-FIVE_YEARS)
        : undefined,
    fiveYearsLater: ifRetiring(FIVE_YEARS),
  };
};
