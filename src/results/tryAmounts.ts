import { HOUSEHOLD, type EngineInput } from '../engine/types';
import { withTotalMonthlyContribution } from './minimumContribution';

export interface TriedAmounts {
  netWorth?: number;
  monthlyContribution?: number;
}

export const totalBalance = ({ accounts }: Pick<EngineInput, 'accounts'>) =>
  accounts.reduce((sum, a) => sum + a.balance, 0);

const withTotalBalance = (input: EngineInput, total: number): EngineInput => {
  const current = totalBalance(input);
  return {
    ...input,
    accounts:
      current > 0
        ? input.accounts.map((a) => ({
            ...a,
            balance: (a.balance * total) / current,
          }))
        : [
            ...input.accounts,
            {
              owner: HOUSEHOLD,
              type: 'taxable',
              balance: total - current,
              monthlyContribution: 0,
            },
          ],
  };
};

export const withTriedAmounts = (
  input: EngineInput,
  { netWorth, monthlyContribution }: TriedAmounts,
): EngineInput => {
  const withBalance =
    netWorth === undefined ? input : withTotalBalance(input, netWorth);
  return monthlyContribution === undefined
    ? withBalance
    : withTotalMonthlyContribution(withBalance, monthlyContribution);
};
