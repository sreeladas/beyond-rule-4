import type { ReturnPath } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { fiTarget, longRunSpending } from './fi';
import { fiMonth } from './milestones';

// Months FI moves, or null when either plan never reaches it.
const monthsBetween = (
  from: number | null,
  to: number | null,
): number | null => (from === null || to === null ? null : to - from);

// Spends less and saves the difference. Once someone has retired, take-home pay
// already turns lower spending into saving, and household contributions stop.
export const monthsSoonerIfCut = (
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
    return monthsBetween(fiMonth(simulate(cut, returns), cut), baseline);
  });
};

// Raises what FI has to support and leaves saving alone, so one simulation
// answers every amount.
export const monthsLaterIfSpendingMore = (
  input: EngineInput,
  monthlyAmounts: number[],
  returns: ReturnPath,
): (number | null)[] => {
  const simulation = simulate(input, returns);
  const baseline = fiMonth(simulation, input);
  return monthlyAmounts.map((amount) => {
    const target = fiTarget(input, longRunSpending(input) + amount * 12);
    return monthsBetween(baseline, fiMonth(simulation, input, target));
  });
};
