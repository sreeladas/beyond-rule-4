import {
  accountsSettingPay,
  contributionsByOwner,
  householdContributions,
  payOf,
  type ContributionSummary,
  type TypeSummary,
} from '../../../plan/contributionSummary';
import { formatWholeMoney } from '../../format/money';
import { usePlan } from '../../state/usePlan';

const TYPE_LABELS = {
  'tax-free': 'Tax-free',
  'tax-deferred': 'Tax-deferred',
  taxable: 'Taxable',
};

const useContributions = () => {
  const { token, snapshot, people } = usePlan();
  return token && snapshot ? contributionsByOwner(snapshot, people) : undefined;
};

const ContributionTable = ({
  caption,
  summary,
}: {
  caption: string;
  summary: ContributionSummary;
}) => {
  const { currency } = usePlan();
  const money = (amount: number) => formatWholeMoney(amount, currency);
  const roomText = ({ type, roomLeft }: TypeSummary) => {
    if (type === 'taxable') return 'No limit';
    return roomLeft === undefined ? 'Not set' : money(roomLeft);
  };

  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="pb-1 text-left font-medium">{caption}</caption>
      <thead className="text-muted-foreground">
        <tr>
          <th scope="col" className="text-left font-normal">
            From YNAB
          </th>
          <th scope="col" className="text-right font-normal">
            Monthly
          </th>
          <th scope="col" className="text-right font-normal">
            Room left
          </th>
        </tr>
      </thead>
      <tbody>
        {summary.byType.map((row) => (
          <tr key={row.type}>
            <th scope="row" className="text-left font-normal">
              {TYPE_LABELS[row.type]}
            </th>
            <td className="text-right">{money(row.monthly)}</td>
            <td className="text-right">{roomText(row)}</td>
          </tr>
        ))}
        <tr className="border-t font-medium">
          <th scope="row" className="text-left font-medium">
            Total
          </th>
          <td className="text-right">{money(summary.monthlyTotal)}</td>
          <td />
        </tr>
      </tbody>
    </table>
  );
};

export const PersonPay = ({ name }: { name: string }) => {
  const { token, snapshot, people, currency } = usePlan();
  if (!token || !snapshot) return null;

  const pay = payOf(snapshot, people, name);
  const { annualIncome, monthlyTakeHome } = pay;
  const source = (setting: 'annualIncome' | 'monthlyTakeHome') => {
    const names = accountsSettingPay(
      snapshot,
      people,
      name,
      setting,
      pay[setting],
    );
    return (
      names.length > 0 && (
        <span className="text-muted-foreground"> from {names.join(', ')}</span>
      )
    );
  };
  const amountText = (amount: number | undefined, unit: string) =>
    amount === undefined
      ? 'Not set'
      : `${formatWholeMoney(amount, currency)}${unit}`;
  return (
    <dl
      aria-label="Pay"
      className="grid grid-cols-[1fr_auto] text-sm tabular-nums"
    >
      <dt>Income{source('annualIncome')}</dt>
      <dd className="text-right">{amountText(annualIncome, '/yr')}</dd>
      <dt>Take-home{source('monthlyTakeHome')}</dt>
      <dd className="text-right">{amountText(monthlyTakeHome, '/mo')}</dd>
    </dl>
  );
};

export const PersonContributions = ({ name }: { name: string }) => {
  const summary = useContributions()?.get(name);
  return (
    summary && <ContributionTable caption="Contributions" summary={summary} />
  );
};

export const HouseholdContributions = () => {
  const { people } = usePlan();
  const summaries = useContributions();
  if (!summaries) return null;

  const household = householdContributions([...summaries.values()]);
  const [onlyPerson] = people;
  const isSameAsOnlyPerson =
    people.length === 1 &&
    summaries.get(onlyPerson!.name)?.monthlyTotal === household.monthlyTotal;
  return isSameAsOnlyPerson ? null : (
    <ContributionTable caption="Household contributions" summary={household} />
  );
};
