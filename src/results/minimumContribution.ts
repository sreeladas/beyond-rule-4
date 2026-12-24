import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { fiTarget, type Goals } from './fi';
import { lastEventIndex } from './milestones';

// Changes the total and keeps its split between accounts.
export const withMonthlyContribution = (
  input: EngineInput,
  total: number,
): EngineInput => {
  const current = input.accounts.reduce(
    (sum, a) => sum + a.monthlyContribution,
    0,
  );
  return {
    ...input,
    accounts:
      current > 0
        ? input.accounts.map((a) => ({
            ...a,
            monthlyContribution: (a.monthlyContribution * total) / current,
          }))
        : [
            ...input.accounts,
            {
              owner: HOUSEHOLD,
              type: 'tax-free',
              balance: 0,
              monthlyContribution: total,
            },
          ],
  };
};

// The smallest monthly contribution, in whole dollars, that reaches FI by
// retirement. Null when none does.
export const minimumContribution = (
  input: EngineInput,
  goals: Goals,
  returns: ReturnPath,
): number | null => {
  const deadline = goals.retirementMonth - input.startMonth;
  if (deadline <= 0) {
    return null;
  }
  const target = fiTarget(input);
  const months = Math.max(deadline, lastEventIndex(input));
  // How far above the target the plan stays, at its lowest point from the
  // deadline to the last life event.
  const margin = (contribution: number): number => {
    const { rows } = simulate(
      { ...withMonthlyContribution(input, contribution), months },
      returns,
    );
    return Math.min(...rows.slice(deadline).map((r) => r.afterTax - target));
  };

  let low = { contribution: 0, margin: margin(0) };
  if (low.margin >= 0) {
    return 0;
  }
  const most = target / (1 - input.tax.taxDeferredWithdrawal) / 12;
  let high = { contribution: most, margin: margin(most) };
  if (high.margin < 0) {
    return null;
  }

  const tryAt = (contribution: number): void => {
    if (contribution <= low.contribution || contribution >= high.contribution) {
      return;
    }
    const tried = { contribution, margin: margin(contribution) };
    if (tried.margin >= 0) {
      high = tried;
    } else {
      low = tried;
    }
  };
  const width = () => high.contribution - low.contribution;

  // Close to a straight line, so guess along it and then test a dollar to the
  // other side. Room limits bend the line; halving covers the worst of that.
  while (width() > 1) {
    const before = width();
    const guess =
      low.contribution + (before * -low.margin) / (high.margin - low.margin);
    tryAt(guess);
    tryAt(high.contribution === guess ? guess - 0.9 : guess + 0.9);
    if (width() > 1 && width() > before / 2) {
      tryAt((low.contribution + high.contribution) / 2);
    }
  }
  const dollars = Math.ceil(low.contribution);
  return margin(dollars) >= 0 ? dollars : dollars + 1;
};
