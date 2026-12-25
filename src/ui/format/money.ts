export const formatMoneyChange = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    signDisplay: 'exceptZero',
    trailingZeroDisplay: 'stripIfInteger',
  }).format(amount);

export const formatWholeMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
    signDisplay: 'negative',
  }).format(amount);

export const formatShortMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
