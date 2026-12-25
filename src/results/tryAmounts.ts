import type { Month } from '../engine/month';
import type { Account, EngineInput } from '../engine/types';
import { totalOf, withTotal } from './accountTotals';
import type { GoalId, Progress } from './goals';

export type AccountGroup = Pick<Account, 'owner' | 'type'>;

export interface TriedAmounts {
  netWorth?: number;
  balances?: (AccountGroup & { balance: number })[];
  monthlyContribution?: number;
}

const isSameGroup = (a: AccountGroup, b: AccountGroup) =>
  a.owner === b.owner && a.type === b.type;

export const onePerOwnerAndType = (accounts: Account[]): Account[] => {
  const merged: Account[] = [];
  for (const account of accounts) {
    const existing = merged.find((a) => isSameGroup(a, account));
    if (existing) {
      existing.balance += account.balance;
      existing.monthlyContribution += account.monthlyContribution;
    } else {
      merged.push({ ...account });
    }
  }
  return merged;
};

export const withTriedBalances = (
  actual: Account[],
  { netWorth, balances = [] }: TriedAmounts,
): Account[] => {
  const moved = actual.map((account) => ({
    ...account,
    balance:
      balances.find((b) => isSameGroup(b, account))?.balance ?? account.balance,
  }));
  if (netWorth === undefined) return moved;
  const accounts = totalOf({ accounts: moved }, 'balance') > 0 ? moved : actual;
  return withTotal({ accounts }, 'balance', netWorth).accounts;
};

export const tryBalance = (
  actual: Account[],
  tried: TriedAmounts,
  group: AccountGroup,
  balance: number,
): TriedAmounts => ({
  netWorth: undefined,
  balances: withTriedBalances(actual, tried).map((account) => ({
    owner: account.owner,
    type: account.type,
    balance: isSameGroup(account, group) ? balance : account.balance,
  })),
});

export const withTriedAmounts = (
  input: EngineInput,
  tried: TriedAmounts,
): EngineInput => {
  const withBalances = {
    ...input,
    accounts: withTriedBalances(onePerOwnerAndType(input.accounts), tried),
  };
  return tried.monthlyContribution === undefined
    ? withBalances
    : withTotal(withBalances, 'monthlyContribution', tried.monthlyContribution);
};

export interface TriedGoalDate {
  month: Month | null;
  monthsLater?: number;
}

export const triedGoalDate = (
  tried: Progress,
  actual: Progress,
  id: GoalId,
): TriedGoalDate | undefined => {
  const monthIn = ({ goals }: Progress) =>
    goals.find((goal) => goal.id === id)?.month;
  const month = monthIn(tried);
  const actualMonth = monthIn(actual);
  if (month === undefined) return undefined;
  return month === null || actualMonth == null
    ? { month }
    : { month, monthsLater: month - actualMonth };
};
