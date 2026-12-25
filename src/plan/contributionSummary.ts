import type { Person, TaxType } from '../engine/types';
import type { HouseholdPerson } from '../storage/savedPlan';
import type { Snapshot, SnapshotAccount } from '../ynab/load';
import {
  accountsByOwner,
  balanceAndContribution,
  highest,
  toPerson,
} from './household';

const TAX_TYPES = ['tax-free', 'tax-deferred', 'taxable'] as const;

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

const ownedBy = (
  { accounts }: Snapshot,
  people: HouseholdPerson[],
  name: string,
) => accountsByOwner(accounts, people).get(name) ?? [];

export const payOf = (
  snapshot: Snapshot,
  people: HouseholdPerson[],
  name: string,
): Person => toPerson(name, ownedBy(snapshot, people, name));

export const accountsSettingPay = (
  snapshot: Snapshot,
  people: HouseholdPerson[],
  name: string,
  setting: 'annualIncome' | 'monthlyTakeHome',
): string[] => {
  const amount = payOf(snapshot, people, name)[setting];
  return amount === undefined
    ? []
    : ownedBy(snapshot, people, name)
        .filter((account) => account.settings[setting] === amount)
        .map((account) => account.name);
};

export const contributionsByOwner = (
  { accounts }: Snapshot,
  people: HouseholdPerson[],
): Map<string, ContributionSummary> =>
  new Map(
    [...accountsByOwner(accounts, people)].map(([owner, owned]) => [
      owner,
      summaryOf(owner, owned),
    ]),
  );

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
