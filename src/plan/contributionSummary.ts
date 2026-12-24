import type { Person, TaxType } from '../engine/types';
import type { HouseholdPerson } from '../storage/savedPlan';
import type { Snapshot, SnapshotAccount } from '../ynab/load';
import {
  balanceAndContribution,
  highest,
  ownerOf,
  toPerson,
} from './assemblePlan';

export const TAX_TYPES = ['tax-free', 'tax-deferred', 'taxable'] as const;

export interface TypeSummary {
  type: TaxType;
  monthly: number;
  roomLeft?: number;
}

export interface ContributionSummary {
  byType: TypeSummary[];
  monthlyTotal: number;
}

const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);

const summarize = (byType: TypeSummary[]): ContributionSummary => ({
  byType,
  monthlyTotal: sum(byType.map((t) => t.monthly)),
});

const summaryOf = (owner: string, owned: SnapshotAccount[]) => {
  const contributions = owned.flatMap((a) => balanceAndContribution(owner, a));
  return summarize(
    TAX_TYPES.map((type) => ({
      type,
      monthly: sum(
        contributions
          .filter((c) => c.type === type)
          .map((c) => c.monthlyContribution),
      ),
      roomLeft:
        type === 'taxable'
          ? undefined
          : highest(
              owned
                .filter((a) => a.settings.taxType === type)
                .map((a) => a.settings.roomAvailable),
            ),
    })),
  );
};

export const payOf = (
  { accounts }: Snapshot,
  people: HouseholdPerson[],
  name: string,
): Person =>
  toPerson(
    name,
    accounts.filter((account) => ownerOf(account, people) === name),
  );

export const accountsSettingPay = (
  { accounts }: Snapshot,
  people: HouseholdPerson[],
  name: string,
  setting: 'annualIncome' | 'monthlyTakeHome',
  amount: number | undefined,
): string[] =>
  accounts
    .filter(
      (account) =>
        amount !== undefined &&
        ownerOf(account, people) === name &&
        account.settings[setting] === amount,
    )
    .map((account) => account.name);

export const contributionsByOwner = (
  { accounts }: Snapshot,
  people: HouseholdPerson[],
): Map<string, ContributionSummary> => {
  const owners = new Set(accounts.map((account) => ownerOf(account, people)));
  return new Map(
    [...owners].map((owner) => [
      owner,
      summaryOf(
        owner,
        accounts.filter((account) => ownerOf(account, people) === owner),
      ),
    ]),
  );
};

export const householdContributions = (
  summaries: ContributionSummary[],
): ContributionSummary =>
  summarize(
    TAX_TYPES.map((type) => {
      const ofType = summaries.flatMap(({ byType }) =>
        byType.filter((t) => t.type === type),
      );
      const rooms = ofType.flatMap(({ roomLeft }) => roomLeft ?? []);
      return {
        type,
        monthly: sum(ofType.map((t) => t.monthly)),
        roomLeft: rooms.length > 0 ? sum(rooms) : undefined,
      };
    }),
  );
