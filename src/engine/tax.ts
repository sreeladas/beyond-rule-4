import type { TaxType } from './types';

export interface TaxRates {
  // Average rate: withdrawals fill the tax brackets from the bottom.
  taxDeferredWithdrawal: number;
  // Marginal rate: a deduction comes off the top bracket.
  taxDeferredDeduction: number;
  taxableGains: number;
  // Only the gain is taxed when a taxable investment is sold.
  taxableGainShare: number;
}

export type WithdrawalRates = Record<TaxType, number>;

export const DEFAULT_TAX_RATES: TaxRates = {
  taxDeferredWithdrawal: 0.26,
  taxDeferredDeduction: 0.4,
  taxableGains: 0.205,
  taxableGainShare: 0.5,
};

export const livingCostRates = (tax: TaxRates): WithdrawalRates => ({
  'tax-free': 0,
  'tax-deferred': tax.taxDeferredWithdrawal,
  taxable: tax.taxableGains * tax.taxableGainShare,
});

export const oneTimeRates = (tax: TaxRates): WithdrawalRates => ({
  'tax-free': 0,
  'tax-deferred': tax.taxDeferredWithdrawal,
  taxable: 0,
});
