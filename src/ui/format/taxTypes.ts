import type { TaxType } from '../../engine/types';

export const TAX_TYPE_LABELS: Record<TaxType, string> = {
  'tax-free': 'Tax-free',
  'tax-deferred': 'Tax-deferred',
  taxable: 'Taxable',
};
