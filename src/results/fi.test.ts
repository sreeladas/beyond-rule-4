import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { simulate } from '../engine/simulate';
import { START, testInput } from '../engine/testInput';
import {
  beforeTax,
  coastShares,
  fiTarget,
  leanFiTarget,
  longRunSpending,
} from './fi';

it('counts planned spending changes before they start', () => {
  const input = testInput({
    events: [
      { id: 'kid', kind: 'spending', month: START + 90, annualAmount: 10000 },
    ],
  });
  expect(longRunSpending(input)).toBe(50000);
  expect(fiTarget(input)).toBe(1250000);
});

it('uses 70% of FI for Lean FI unless lean spending is set', () => {
  const goals = { retirementMonth: START + 120 };
  expect(leanFiTarget(testInput(), goals)).toBeCloseTo(700000);
  expect(
    leanFiTarget(testInput(), { ...goals, leanAnnualSpending: 30000 }),
  ).toBe(750000);
});

it('raises the FI number to cover tax on the accounts actually held', () => {
  const numberFor = (type: 'tax-free' | 'tax-deferred' | 'taxable') => {
    const input = testInput({
      months: 0,
      accounts: [{ owner: 'S', type, balance: 500, monthlyContribution: 0 }],
    });
    const { rows } = simulate(input, steadyReturn('expected', 0.07, 0));
    return beforeTax(fiTarget(input), rows[0]!);
  };
  expect(numberFor('tax-free')).toBeCloseTo(1000000);
  expect(numberFor('tax-deferred')).toBeCloseTo(1000000 / 0.74);
  expect(numberFor('taxable')).toBeCloseTo(1000000 / 0.8975);
});

it('discounts the coast target back from retirement', () => {
  const shares = coastShares(steadyReturn('expected', 0.07, 60), 24, 61);
  expect(shares[0]).toBeCloseTo(1 / 1.07 ** 2);
  expect(shares[12]).toBeCloseTo(1 / 1.07);
  expect(shares.slice(24).every((share) => share === 1)).toBe(true);
});
