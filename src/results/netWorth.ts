import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, Simulation } from '../engine/types';
import {
  afterTaxFiTarget,
  balanceNeededBeforeTax,
  shareOfTargetNeededToCoast,
} from './fi';

export interface NetWorthPoint {
  month: Month;
  netWorth: number;
  fi: number;
  coast?: number;
}

const MONTHS_SHOWN_AFTER_FI = 60;

export const netWorthUntilAfterFi = (
  { rows }: Simulation,
  input: EngineInput,
  returns: ReturnPath,
  fiMonth: Month | null,
  retirementMonth: Month | undefined,
): NetWorthPoint[] => {
  const target = afterTaxFiTarget(input);
  const shares =
    retirementMonth !== undefined && retirementMonth > input.startMonth
      ? shareOfTargetNeededToCoast(
          returns,
          retirementMonth - input.startMonth,
          rows.length,
        )
      : undefined;
  const lastMonth =
    fiMonth === null ? Infinity : fiMonth + MONTHS_SHOWN_AFTER_FI;

  return rows
    .filter(({ month }) => month <= lastMonth)
    .map((row, i) => ({
      month: row.month,
      netWorth: row.total,
      fi: balanceNeededBeforeTax(target, row),
      coast: shares && balanceNeededBeforeTax(target * shares[i]!, row),
    }));
};
