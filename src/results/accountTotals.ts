import { HOUSEHOLD, type EngineInput } from '../engine/types';

type AccountAmount = 'balance' | 'monthlyContribution';

export const totalOf = (
  { accounts }: Pick<EngineInput, 'accounts'>,
  amount: AccountAmount,
): number => accounts.reduce((sum, a) => sum + a[amount], 0);

export const withTotal = <T extends Pick<EngineInput, 'accounts'>>(
  input: T,
  amount: AccountAmount,
  total: number,
): T => {
  const current = totalOf(input, amount);
  return {
    ...input,
    accounts:
      current > 0
        ? input.accounts.map((a) => ({
            ...a,
            [amount]: (a[amount] * total) / current,
          }))
        : [
            ...input.accounts,
            {
              owner: HOUSEHOLD,
              type: 'taxable',
              balance: 0,
              monthlyContribution: 0,
              [amount]: total - current,
            },
          ],
  };
};
