import { expect, it } from 'vitest';
import { DEFAULT_TAX_RATES, livingCostRates, oneTimeRates } from './tax';

it('taxes half of a taxable withdrawal for living costs', () => {
  expect(livingCostRates(DEFAULT_TAX_RATES)).toEqual({
    'tax-free': 0,
    'tax-deferred': 0.26,
    taxable: 0.1025,
  });
});

it('taxes one-time withdrawals only from tax-deferred accounts', () => {
  expect(oneTimeRates(DEFAULT_TAX_RATES)).toEqual({
    'tax-free': 0,
    'tax-deferred': 0.26,
    taxable: 0,
  });
});
