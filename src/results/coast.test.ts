import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { START, testInput } from '../engine/testInput';
import { coastDates } from './coast';
import { HORIZON_MONTHS } from './fi';

const RETIREMENT = START + 120;

const coastWithSavings = (balance: number) => {
  const input = testInput({
    months: HORIZON_MONTHS,
    people: [{ id: 'S', monthlyTakeHome: 6000 }],
    accounts: [
      { owner: 'S', type: 'tax-free', balance, monthlyContribution: 2500 },
    ],
    annualSpending: 40000,
    events: [
      { id: 'S', kind: 'retirement', month: RETIREMENT, owner: 'S' },
    ],
  });
  return coastDates(
    input,
    steadyReturn('expected', 0.07, HORIZON_MONTHS),
    RETIREMENT,
  )!;
};

it('counts the extra years of saving when retiring later', () => {
  const { asPlanned, fiveYearsLater } = coastWithSavings(120000);
  expect(asPlanned.month).toBeNull();
  expect(fiveYearsLater.month).toBeGreaterThan(RETIREMENT);
  expect(fiveYearsLater.month).toBeLessThanOrEqual(RETIREMENT + 60);
});

it('lets saving stop sooner the later retirement is', () => {
  const { fiveYearsEarlier, asPlanned, fiveYearsLater } =
    coastWithSavings(450000);
  expect(fiveYearsEarlier!.month).toBeNull();
  expect(asPlanned.month).toBeLessThan(RETIREMENT);
  expect(fiveYearsLater.month).toBeLessThan(asPlanned.month!);
});
