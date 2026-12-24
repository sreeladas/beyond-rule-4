import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow, Simulation } from '../engine/types';
import {
  balanceNeededBeforeTax,
  shareOfTargetNeededToCoast,
  afterTaxFiTarget,
  afterTaxLeanFiTarget,
  type Goals,
} from './fi';

export type MilestoneId =
  | 'half-fi'
  | 'lean-fi'
  | 'flex-fi'
  | 'fi'
  | 'fat-fi'
  | 'one-and-a-half-fi'
  | 'coast'
  | 'coast-5-years-earlier'
  | 'coast-5-years-later'
  | 'returns-exceed-contributions';

export interface Milestone {
  id: MilestoneId;
  month: Month | null;
  netWorth: number | null;
}

const FI_SHARES = [
  ['half-fi', 0.5],
  ['flex-fi', 0.8],
  ['fi', 1],
  ['fat-fi', 1.2],
  ['one-and-a-half-fi', 1.5],
] as const;

const FIVE_YEARS = 60;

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

export const milestones = (
  simulation: Simulation,
  input: EngineInput,
  goals: Goals,
  returns: ReturnPath,
): Milestone[] => {
  const target = afterTaxFiTarget(input);
  const reached = (
    id: MilestoneId,
    isReached: (row: MonthRow, index: number) => boolean,
  ): Milestone => {
    const row = firstRowReachedAndKeptThroughLastEvent(
      simulation,
      input,
      isReached,
    );
    return { id, month: row?.month ?? null, netWorth: row?.total ?? null };
  };
  const coast = (id: MilestoneId, retirementMonth: Month): Milestone => {
    const shares = shareOfTargetNeededToCoast(
      returns,
      retirementMonth - input.startMonth,
      simulation.rows.length,
    );
    return reached(id, (row, i) => row.afterTax >= target * shares[i]!);
  };
  const principal = principalByRow(simulation);

  return [
    ...FI_SHARES.map(([id, share]) =>
      reached(id, (row) => row.afterTax >= target * share),
    ),
    reached(
      'lean-fi',
      (row) => row.afterTax >= afterTaxLeanFiTarget(input, goals),
    ),
    coast('coast', goals.retirementMonth),
    coast('coast-5-years-earlier', goals.retirementMonth - FIVE_YEARS),
    coast('coast-5-years-later', goals.retirementMonth + FIVE_YEARS),
    reached(
      'returns-exceed-contributions',
      (row, i) => row.total > 0 && row.total - principal[i]! >= principal[i]!,
    ),
  ];
};

export interface FiNumbers {
  fi: number;
  leanFi: number;
  coast: number;
}

export const balancesNeededToday = (
  simulation: Simulation,
  input: EngineInput,
  goals: Goals,
  returns: ReturnPath,
): FiNumbers => {
  const today = simulation.rows[0]!;
  const fi = balanceNeededBeforeTax(afterTaxFiTarget(input), today);
  const [coastShare = 1] = shareOfTargetNeededToCoast(
    returns,
    goals.retirementMonth - input.startMonth,
    1,
  );
  return {
    fi,
    leanFi: balanceNeededBeforeTax(afterTaxLeanFiTarget(input, goals), today),
    coast: fi * coastShare,
  };
};
