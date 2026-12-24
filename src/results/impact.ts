import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { afterTaxFiTarget, spendingAfterAllPlannedChanges } from './fi';
import { fiMonth } from './milestones';

const monthsBetweenIfBothReached = (
  from: number | null,
  to: number | null,
): number | null => (from === null || to === null ? null : to - from);

export const monthsSoonerIfCutAndSaved = (
  input: EngineInput,
  monthlyAmounts: number[],
  returns: ReturnPath,
): (number | null)[] => {
  const baseline = fiMonth(simulate(input, returns), input);
  return monthlyAmounts.map((amount) => {
    const cut: EngineInput = {
      ...input,
      annualSpending: input.annualSpending - amount * 12,
      accounts: [
        ...input.accounts,
        {
          owner: HOUSEHOLD,
          type: 'tax-free',
          balance: 0,
          monthlyContribution: amount,
        },
      ],
    };
    return monthsBetweenIfBothReached(
      fiMonth(simulate(cut, returns), cut),
      baseline,
    );
  });
};

export const monthsLaterIfSpendingMoreAndSavingTheSame = (
  input: EngineInput,
  monthlyAmounts: number[],
  returns: ReturnPath,
): (number | null)[] => {
  const simulation = simulate(input, returns);
  const baseline = fiMonth(simulation, input);
  return monthlyAmounts.map((amount) => {
    const target = afterTaxFiTarget(
      input,
      spendingAfterAllPlannedChanges(input) + amount * 12,
    );
    return monthsBetweenIfBothReached(
      baseline,
      fiMonth(simulation, input, target),
    );
  });
};
