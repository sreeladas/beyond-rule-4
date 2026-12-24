import type { Month } from '../engine/month';
import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { withRetirementsMovedBy } from './coast';
import { afterTaxFiTarget, type Goals } from './fi';
import { lastEventIndex } from './milestones';

export type MinimumContribution = number | 'date-passed' | 'out-of-reach';

export interface ContributionToRetire {
  retirementMonth: Month;
  now: number;
  needed: MinimumContribution;
}

const totalMonthlyContribution = (input: EngineInput): number =>
  input.accounts.reduce((sum, a) => sum + a.monthlyContribution, 0);

export const withTotalMonthlyContribution = (
  input: EngineInput,
  total: number,
): EngineInput => {
  const current = totalMonthlyContribution(input);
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

export const minimumContribution = (
  input: EngineInput,
  goals: Goals,
  returns: ReturnPath,
): MinimumContribution => {
  const horizon = returns.monthlyRealGrowthFactors.length;
  const deadline = Math.min(goals.retirementMonth - input.startMonth, horizon);
  if (deadline <= 0) {
    return 'date-passed';
  }
  const target = afterTaxFiTarget(input);
  const months = Math.min(Math.max(deadline, lastEventIndex(input)), horizon);
  const lowestMarginAfterDeadline = (contribution: number): number => {
    const { rows } = simulate(
      { ...withTotalMonthlyContribution(input, contribution), months },
      returns,
    );
    return Math.min(...rows.slice(deadline).map((r) => r.afterTax - target));
  };

  let low = { contribution: 0, margin: lowestMarginAfterDeadline(0) };
  if (low.margin >= 0) {
    return 0;
  }
  const most =
    target / (1 - input.tax.averageRateOnTaxDeferredWithdrawals) / 12;
  let high = { contribution: most, margin: lowestMarginAfterDeadline(most) };
  if (high.margin < 0) {
    return 'out-of-reach';
  }

  const tryAt = (contribution: number): void => {
    if (contribution <= low.contribution || contribution >= high.contribution) {
      return;
    }
    const tried = {
      contribution,
      margin: lowestMarginAfterDeadline(contribution),
    };
    if (tried.margin >= 0) {
      high = tried;
    } else {
      low = tried;
    }
  };
  const width = () => high.contribution - low.contribution;

  // Margin rises almost in a straight line, so interpolate and then probe a dollar
  // to the other side. Halve when room limits bend the line too much for that.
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
  return lowestMarginAfterDeadline(dollars) >= 0 ? dollars : dollars + 1;
};

export const contributionToRetire = (
  input: EngineInput,
  returns: ReturnPath,
  plannedRetirement: Month,
  retirementMonth: Month,
): ContributionToRetire => ({
  retirementMonth,
  now: totalMonthlyContribution(input),
  needed: minimumContribution(
    withRetirementsMovedBy(input, retirementMonth - plannedRetirement),
    { retirementMonth },
    returns,
  ),
});
