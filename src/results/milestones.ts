import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import type { EngineInput, MonthRow, Simulation } from '../engine/types';
import {
  beforeTax,
  coastShares,
  fiTarget,
  leanFiTarget,
  type Goals,
} from './fi';

export type MilestoneId =
  | 'tenth-fi'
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
  month: Month | null; // null when never reached
  netWorth: number | null;
}

const FI_SHARES = [
  ['tenth-fi', 0.1],
  ['half-fi', 0.5],
  ['flex-fi', 0.8],
  ['fi', 1],
  ['fat-fi', 1.2],
  ['one-and-a-half-fi', 1.5],
] as const;

const FIVE_YEARS = 60;

export const lastEventIndex = (input: EngineInput): number =>
  input.events.reduce((last, e) => {
    const end = e.kind === 'monthly' ? (e.until ?? e.month) : e.month;
    return Math.max(last, end - input.startMonth);
  }, 0);

// The first month a goal is reached and then stays reached through the last life
// event, so a later down payment can undo it. After that event only spending in
// retirement brings savings down, which doesn't undo it.
export const reachedRow = (
  { rows }: Simulation,
  input: EngineInput,
  isReached: (row: MonthRow, index: number) => boolean,
): MonthRow | null => {
  const settled = Math.min(lastEventIndex(input), rows.length - 1);
  if (!isReached(rows[settled]!, settled)) {
    return rows.find((row, i) => i > settled && isReached(row, i)) ?? null;
  }
  let first = settled;
  while (first > 0 && isReached(rows[first - 1]!, first - 1)) {
    first--;
  }
  return rows[first]!;
};

export const fiMonth = (
  simulation: Simulation,
  input: EngineInput,
  target = fiTarget(input),
): Month | null =>
  reachedRow(simulation, input, (row) => row.afterTax >= target)?.month ?? null;

const principalByRow = ({ rows }: Simulation): number[] => {
  let principal = rows[0]!.total;
  return rows.map((row, i) => {
    if (i > 0) {
      principal += row.accounts.reduce(
        (sum, a) => sum + a.deposited - a.withdrawn,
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
  const target = fiTarget(input);
  const reached = (
    id: MilestoneId,
    isReached: (row: MonthRow, index: number) => boolean,
  ): Milestone => {
    const row = reachedRow(simulation, input, isReached);
    return { id, month: row?.month ?? null, netWorth: row?.total ?? null };
  };
  const coast = (id: MilestoneId, retirementMonth: Month): Milestone => {
    const shares = coastShares(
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
    reached('lean-fi', (row) => row.afterTax >= leanFiTarget(input, goals)),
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

// What each goal takes today, before tax.
export const fiNumbersToday = (
  simulation: Simulation,
  input: EngineInput,
  goals: Goals,
  returns: ReturnPath,
): FiNumbers => {
  const today = simulation.rows[0]!;
  const fi = beforeTax(fiTarget(input), today);
  const [coastShare = 1] = coastShares(
    returns,
    goals.retirementMonth - input.startMonth,
    1,
  );
  return {
    fi,
    leanFi: beforeTax(leanFiTarget(input, goals), today),
    coast: fi * coastShare,
  };
};
