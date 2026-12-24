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
  }).format(amount);

export const formatShortMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
    trailingZeroDisplay: 'stripIfInteger',
  }).format(amount);
