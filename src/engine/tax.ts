import type { TaxType } from './types';

export interface TaxRates {
  averageRateOnTaxDeferredWithdrawals: number;
  marginalRateOnTaxDeferredDeductions: number;
  rateOnTaxableGains: number;
  gainShareOfTaxableWithdrawals: number;
}

export type WithdrawalRates = Record<TaxType, number>;

export const DEFAULT_TAX_RATES: TaxRates = {
  averageRateOnTaxDeferredWithdrawals: 0.26,
  marginalRateOnTaxDeferredDeductions: 0.4,
  rateOnTaxableGains: 0.205,
  gainShareOfTaxableWithdrawals: 0.5,
};

export const livingCostRates = (tax: TaxRates): WithdrawalRates => ({
  'tax-free': 0,
  'tax-deferred': tax.averageRateOnTaxDeferredWithdrawals,
  taxable: tax.rateOnTaxableGains * tax.gainShareOfTaxableWithdrawals,
});

export const oneTimeRates = (tax: TaxRates): WithdrawalRates => ({
  'tax-free': 0,
  'tax-deferred': tax.averageRateOnTaxDeferredWithdrawals,
  taxable: 0,
});
