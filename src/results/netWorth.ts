import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow, Simulation } from '../engine/types';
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
  yearsAtCoast?: number;
}

export interface NetWorthOverTime {
  untilAfterFi: NetWorthPoint[];
  untilYearsAtCoastEnd: NetWorthPoint[];
}

const MONTHS_SHOWN_AFTER_FI = 60;

const growthUntilFi = (
  today: MonthRow,
  target: number,
  returns: ReturnPath,
): { balances: number[]; reachesFi: boolean } => {
  const fi = balanceNeededBeforeTax(target, today);
  const balances = [today.total];
  for (const factor of returns.monthlyRealGrowthFactors) {
    if (balances.at(-1)! >= fi) break;
    balances.push(balances.at(-1)! * factor);
  }
  return { balances, reachesFi: balances.at(-1)! >= fi };
};

export const netWorthOverTime = (
  simulation: Simulation,
  input: EngineInput,
  returns: ReturnPath,
  fiMonth: Month | null,
  retirementMonth: Month | undefined,
): NetWorthOverTime => {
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
  const yearsAtCoast = growthUntilFi(rows[0]!, target, returns);

  const points = rows.map((row, i) => {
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
      yearsAtCoast: yearsAtCoast.balances[i],
    };
  });
  const lengthUntilAfterFi =
    fiMonth === null
      ? points.length
      : fiMonth - input.startMonth + MONTHS_SHOWN_AFTER_FI + 1;
  return {
    untilAfterFi: points.slice(0, lengthUntilAfterFi),
    untilYearsAtCoastEnd: points.slice(
      0,
      yearsAtCoast.reachesFi
        ? Math.max(lengthUntilAfterFi, yearsAtCoast.balances.length)
        : lengthUntilAfterFi,
    ),
  };
};
