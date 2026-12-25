import {
  HOUSEHOLD,
  type Account,
  type Person,
  type RegisteredType,
  type Room,
} from '../engine/types';
import type { HouseholdPerson } from '../storage/savedPlan';
import type { SnapshotAccount } from '../ynab/load';

const REGISTERED_TYPES: RegisteredType[] = ['tax-free', 'tax-deferred'];

export const ownerOf = (
  account: SnapshotAccount,
  household: HouseholdPerson[],
) => {
  const [firstWord = ''] = account.name.trim().toLowerCase().split(/\s+/);
  const owner = household.find(
    ({ name }) => name.trim().toLowerCase() === firstWord,
  );
  return owner?.name ?? HOUSEHOLD;
};

export const accountsByOwner = (
  accounts: SnapshotAccount[],
  people: HouseholdPerson[],
): Map<string, SnapshotAccount[]> => {
  const owners = new Map<string, SnapshotAccount[]>();
  for (const account of accounts) {
    const owner = ownerOf(account, people);
    owners.set(owner, [...(owners.get(owner) ?? []), account]);
  }
  return owners;
};

export const highest = (amounts: (number | undefined)[]) => {
  const noted = amounts.filter((amount) => amount !== undefined);
  return noted.length > 0 ? Math.max(...noted) : undefined;
};

export const toPerson = (id: string, owned: SnapshotAccount[]): Person => ({
  id,
  monthlyTakeHome: highest(owned.map((a) => a.settings.monthlyTakeHome)),
  annualIncome: highest(owned.map((a) => a.settings.annualIncome)),
});

export const hasRoomNote = ({ settings }: SnapshotAccount) =>
  settings.annualIncome !== undefined ||
  (REGISTERED_TYPES.some((type) => type === settings.taxType) &&
    (settings.roomAvailable !== undefined ||
      settings.roomAddedPerYear !== undefined));

export const toRooms = (owner: string, owned: SnapshotAccount[]): Room[] =>
  REGISTERED_TYPES.map((type) => {
    const ofType = owned.filter((a) => a.settings.taxType === type);
    return {
      owner,
      type,
      available: highest(ofType.map((a) => a.settings.roomAvailable)) ?? 0,
      addedPerYear: highest(ofType.map((a) => a.settings.roomAddedPerYear)),
    };
  });

export const balanceAndContribution = (
  owner: string,
  { savingsBalance, settings }: SnapshotAccount,
): Account[] => {
  const { taxType = 'taxable', monthlyContribution = 0 } = settings;
  const contributionType = owner === HOUSEHOLD ? 'taxable' : taxType;
  return [
    { owner, type: taxType, balance: savingsBalance, monthlyContribution: 0 },
    { owner, type: contributionType, balance: 0, monthlyContribution },
  ].filter((a) => a.balance !== 0 || a.monthlyContribution !== 0);
};
