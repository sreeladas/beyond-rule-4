import type { Month } from '../engine/month';
import type { EngineInput, Simulation } from '../engine/types';
import {
  afterTaxFiTarget,
  afterTaxLeanFiTarget,
  balanceNeededBeforeTax,
  type Goals,
} from './fi';

export interface NetWorthPoint {
  month: Month;
  netWorth: number;
  fullFi: number;
  leanFi: number;
}

const MONTHS_SHOWN_AFTER_FI = 60;

export const netWorthUntilAfterFi = (
  { rows }: Simulation,
  input: EngineInput,
  goals: Pick<Goals, 'leanAnnualSpending'>,
  fullFiMonth: Month | null,
): NetWorthPoint[] => {
  const fullTarget = afterTaxFiTarget(input);
  const leanTarget = afterTaxLeanFiTarget(input, goals);
  const lastMonth =
    fullFiMonth === null ? Infinity : fullFiMonth + MONTHS_SHOWN_AFTER_FI;

  return rows
    .filter(({ month }) => month <= lastMonth)
    .map((row) => ({
      month: row.month,
      netWorth: row.total,
      fullFi: balanceNeededBeforeTax(fullTarget, row),
      leanFi: balanceNeededBeforeTax(leanTarget, row),
    }));
};
