export const formatMoneyChange = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    signDisplay: 'exceptZero',
    trailingZeroDisplay: 'stripIfInteger',
  }).format(amount);
