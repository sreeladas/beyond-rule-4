import { ChevronDownIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { HOUSEHOLD } from '../../../engine/types';
import { totalOf } from '../../../results/accountTotals';
import type { GoalId } from '../../../results/goals';
import {
  triedGoalDate,
  tryBalance,
  withTriedBalances,
  type AccountGroup,
} from '../../../results/tryAmounts';
import type { HouseholdPerson } from '../../../storage/savedPlan';
import { ForecastSlot } from '../../components/ForecastSlot';
import { Button } from '../../components/ui/button';
import { formatDuration, formatReachedMonth } from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { TAX_TYPE_LABELS } from '../../format/taxTypes';
import { matchesMedia, PHONE_WIDTH } from '../../lib/mediaQuery';
import { usePlan, useTriedAmounts } from '../../state/usePlan';

const LOWEST_NET_WORTH_MAX = 100_000;
const LOWEST_CONTRIBUTION_MAX = 2_000;

const RESULTS: { id: GoalId; label: string }[] = [
  { id: 'fi', label: 'FI' },
  { id: 'coast', label: 'Coast FI' },
];

const sliderRange = (actual: number, lowestMax: number) => {
  const atLeast = Math.max(actual * 2, lowestMax);
  const step = 10 ** (Math.floor(Math.log10(atLeast)) - 2);
  return { min: 0, max: Math.ceil(atLeast / step) * step, step };
};

interface AmountSliderProps {
  label: string;
  actual: number;
  amount: number;
  lowestMax: number;
  onSlide: (amount: number) => void;
}

const AmountSlider = ({
  label,
  actual,
  amount,
  lowestMax,
  onSlide,
}: AmountSliderProps) => {
  const { currency } = usePlan();
  const id = useId();
  const amountText = formatWholeMoney(amount, currency);

  return (
    <div className="grid content-start gap-1">
      <div className="flex flex-wrap justify-between gap-x-2">
        <label htmlFor={id}>{label}</label>
        <span className="font-medium tabular-nums">{amountText}</span>
      </div>
      <input
        id={id}
        type="range"
        className="h-6 w-full cursor-pointer accent-primary"
        {...sliderRange(actual, lowestMax)}
        value={amount}
        aria-valuetext={amountText}
        onChange={({ target }) => onSlide(target.valueAsNumber)}
      />
    </div>
  );
};

const accountLabel = (
  { owner, type }: AccountGroup,
  people: HouseholdPerson[],
) => {
  const typeLabel = TAX_TYPE_LABELS[type];
  if (people.length === 0) return typeLabel;
  return owner === HOUSEHOLD
    ? `Shared ${typeLabel.toLowerCase()}`
    : `${owner}’s ${typeLabel.toLowerCase()}`;
};

const NetWorthSliders = () => {
  const { actualAmounts, people, dispatch } = usePlan();
  const triedAmounts = useTriedAmounts();
  const [isSplit, setIsSplit] = useState(false);
  const accountsId = useId();
  const { netWorth, accounts } = actualAmounts!;
  const tried = withTriedBalances(accounts, triedAmounts);
  const rows = accounts.flatMap((account, i) =>
    account.balance > 0 ? [{ account, amount: tried[i]!.balance }] : [],
  );

  return (
    <div className="grid content-start gap-2">
      <AmountSlider
        label="Net worth today"
        actual={netWorth}
        amount={totalOf({ accounts: tried }, 'balance')}
        lowestMax={LOWEST_NET_WORTH_MAX}
        onSlide={(amount) =>
          dispatch({ type: 'try-amounts', amounts: { netWorth: amount } })
        }
      />
      {rows.length > 1 && (
        <>
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2 justify-self-start text-muted-foreground"
            aria-expanded={isSplit}
            aria-controls={accountsId}
            onClick={() => setIsSplit(!isSplit)}
          >
            By account
            <ChevronDownIcon className={isSplit ? 'rotate-180' : ''} />
          </Button>
          <div
            id={accountsId}
            hidden={!isSplit}
            className="grid gap-3 border-l pl-3"
          >
            {rows.map(({ account, amount }) => (
              <AmountSlider
                key={`${account.owner} ${account.type}`}
                label={accountLabel(account, people)}
                actual={account.balance}
                amount={amount}
                // Its share of the net worth slider, so both reach the end together.
                lowestMax={(LOWEST_NET_WORTH_MAX * account.balance) / netWorth}
                onSlide={(balance) =>
                  dispatch({
                    type: 'try-amounts',
                    amounts: tryBalance(
                      accounts,
                      triedAmounts,
                      account,
                      balance,
                    ),
                  })
                }
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const ContributionSlider = () => {
  const { actualAmounts, dispatch } = usePlan();
  const triedAmounts = useTriedAmounts();
  const actual = actualAmounts!.monthlyContribution;
  return (
    <AmountSlider
      label="Monthly contribution"
      actual={actual}
      amount={triedAmounts.monthlyContribution ?? actual}
      lowestMax={LOWEST_CONTRIBUTION_MAX}
      onSlide={(monthlyContribution) =>
        dispatch({ type: 'try-amounts', amounts: { monthlyContribution } })
      }
    />
  );
};

const differenceText = (months: number) =>
  months === 0
    ? 'No change'
    : `${formatDuration(Math.abs(months))} ${months < 0 ? 'sooner' : 'later'}`;

const Result = ({ id, label }: { id: GoalId; label: string }) => {
  const { forecast, actualForecast } = usePlan();
  const date = triedGoalDate(forecast!.progress, actualForecast!.progress, id);
  if (!date) return null;

  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{formatReachedMonth(date.month)}</dd>
      {date.monthsLater !== undefined && (
        <dd className="text-muted-foreground">
          {differenceText(date.monthsLater)}
        </dd>
      )}
    </div>
  );
};

interface WhatIfProps {
  isOpen: boolean;
  onToggle: () => void;
}

const WhatIf = ({ isOpen, onToggle }: WhatIfProps) => {
  const { dispatch } = usePlan();
  const triedAmounts = useTriedAmounts();
  const headingId = useId();
  const contentId = useId();
  const isTrying = Object.keys(triedAmounts).length > 0;
  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 grid content-start gap-4 rounded-xl border bg-card p-4 text-sm lg:mt-8"
    >
      <div className="relative">
        <h2 id={headingId} className="font-semibold">
          <button
            type="button"
            className="flex h-7 w-full items-center justify-between"
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={onToggle}
          >
            What if?
            <ChevronDownIcon
              className={`size-5 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </h2>
        {isTrying && (
          <Button
            variant="outline"
            size="sm"
            className="absolute top-0 right-8"
            onClick={() => dispatch({ type: 'stop-trying-amounts' })}
          >
            Reset
          </Button>
        )}
      </div>
      <div id={contentId} hidden={!isOpen} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <NetWorthSliders />
          <ContributionSlider />
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {RESULTS.map((result) => (
            <Result key={result.id} {...result} />
          ))}
        </dl>
      </div>
    </section>
  );
};

export const Levers = () => {
  const [isOpen, setIsOpen] = useState(() => !matchesMedia(PHONE_WIDTH));
  return (
    <ForecastSlot
      placeholderClassName={`mt-4 lg:mt-8 ${isOpen ? 'h-80 lg:h-74' : 'h-15.5'}`}
    >
      <WhatIf isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
    </ForecastSlot>
  );
};
