import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, Simulation } from '../engine/types';
import { FIVE_YEARS } from './coast';
import {
  afterTaxFiTarget,
  balanceNeededBeforeTax,
  shareOfTargetNeededToCoast,
} from './fi';
import { principalByRow } from './milestones';

export interface NetWorthPoint {
  month: Month;
  netWorth: number;
  contributions: number;
  returns: number;
  fi: number;
  coast?: number;
  coastFiveYearsEarlier?: number;
  coastFiveYearsLater?: number;
}

const MONTHS_SHOWN_AFTER_FI = 60;

export const netWorthUntilAfterFi = (
  simulation: Simulation,
  input: EngineInput,
  returns: ReturnPath,
  fiMonth: Month | null,
  retirementMonth: Month | undefined,
): NetWorthPoint[] => {
  const { rows } = simulation;
  const target = afterTaxFiTarget(input);
  const principal = principalByRow(simulation);
  const canCoast =
    retirementMonth !== undefined && retirementMonth > input.startMonth;
  const coastLine = (monthsLater: number) => {
    if (!canCoast) return undefined;
    const monthsAway = retirementMonth + monthsLater - input.startMonth;
    if (monthsAway <= 0) return undefined;
    const shares = shareOfTargetNeededToCoast(returns, monthsAway, rows.length);
    return rows.map((row, i) =>
      balanceNeededBeforeTax(target * shares[i]!, row),
    );
  };
  const coast = coastLine(0);
  const coastFiveYearsEarlier = coastLine(-FIVE_YEARS);
  const coastFiveYearsLater = coastLine(FIVE_YEARS);
  const lastMonth =
    fiMonth === null ? Infinity : fiMonth + MONTHS_SHOWN_AFTER_FI;

  return rows
    .filter(({ month }) => month <= lastMonth)
    .map((row, i) => {
      // Retirement can withdraw more than was ever put in.
      const contributions = Math.max(0, principal[i]!);
      return {
        month: row.month,
        netWorth: row.total,
        contributions,
        returns: row.total - contributions,
        fi: balanceNeededBeforeTax(target, row),
        coast: coast?.[i],
        coastFiveYearsEarlier: coastFiveYearsEarlier?.[i],
        coastFiveYearsLater: coastFiveYearsLater?.[i],
      };
    });
};
