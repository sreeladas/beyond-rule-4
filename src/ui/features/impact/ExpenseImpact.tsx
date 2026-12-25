import { ChevronDownIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import type { CategoryImpact, CutEffect } from '../../../results/impact';
import { ForecastSlot } from '../../components/ForecastSlot';
import {
  HoverOrTapTooltip,
  TooltipProvider,
} from '../../components/ui/tooltip';
import {
  formatDuration,
  formatMonth,
  formatReachedMonth,
} from '../../format/dates';
import { formatWholeMoney } from '../../format/money';
import { usePlan, type ExpenseImpact as Impact } from '../../state/usePlan';

const effectOnFi = (effect: CutEffect) => {
  switch (effect.kind) {
    case 'sooner':
      return formatDuration(effect.months);
    case 'now-in-reach':
      return `Reached in ${formatMonth(effect.month)}`;
    case 'already-reached':
      return 'Already reached';
    case 'out-of-reach':
      return formatReachedMonth(null);
  }
};

const effectOnCoast = (effect: CutEffect) => {
  switch (effect.kind) {
    case 'sooner':
      return `Coast FI: ${formatDuration(effect.months)} sooner`;
    case 'now-in-reach':
      return `Coast FI: reached in ${formatMonth(effect.month)}`;
    case 'already-reached':
      return 'Coast FI: already reached';
    case 'out-of-reach':
      return 'Coast FI: still not in time to retire';
  }
};

const extraSpendingText = (
  { monthlyAmount, monthsLater }: Impact['extraSpending'],
  currency: string,
) => {
  const spendingMore = `Spending ${formatWholeMoney(monthlyAmount, currency)} more a month`;
  return monthsLater === null
    ? `${spendingMore} puts FI out of reach, if you keep saving the same amount.`
    : `${spendingMore} moves FI ${formatDuration(monthsLater)} later, if you keep saving the same amount.`;
};

const CategoryRow = ({
  category: { name, monthlyAmount, onFi, onCoast },
  currency,
}: {
  category: CategoryImpact;
  currency: string;
}) => (
  <tr className="border-t">
    <th scope="row" className="py-2 text-left font-normal">
      {name}
    </th>
    <td className="px-2 py-2 text-right tabular-nums">
      {formatWholeMoney(monthlyAmount, currency)}
    </td>
    <td className="py-2 text-right whitespace-nowrap">
      {onCoast ? (
        <HoverOrTapTooltip content={effectOnCoast(onCoast)}>
          <button
            type="button"
            className="text-right underline decoration-muted-foreground decoration-dotted underline-offset-4"
          >
            {effectOnFi(onFi)}
          </button>
        </HoverOrTapTooltip>
      ) : (
        effectOnFi(onFi)
      )}
    </td>
  </tr>
);

const ImpactDetails = () => {
  const { actualForecast, currency } = usePlan();
  const { categories, extraSpending } = useMemo(
    () => actualForecast!.expenseImpact(),
    [actualForecast],
  );
  const reachesFi = actualForecast!.progress.goals.some(
    ({ id, month }) => id === 'fi' && month !== null,
  );
  const alreadyFi = categories.every(
    ({ onFi }) => onFi.kind === 'already-reached',
  );

  return (
    <div className="grid gap-4 px-4 py-3">
      {reachesFi && <p>{extraSpendingText(extraSpending, currency)}</p>}
      {alreadyFi ? (
        <p>You’ve already reached FI, so no cut would bring it sooner.</p>
      ) : (
        <TooltipProvider>
          <table className="w-full">
            <caption className="pb-2 text-left text-muted-foreground">
              How much sooner you’d reach FI if you cut a category and invested
              the money.
            </caption>
            <thead>
              <tr>
                <th scope="col" className="py-2 text-left font-medium">
                  Category
                </th>
                <th scope="col" className="px-2 py-2 text-right font-medium">
                  Monthly FI budget
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  FI sooner by
                </th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  currency={currency}
                />
              ))}
            </tbody>
          </table>
        </TooltipProvider>
      )}
    </div>
  );
};

const ImpactSection = () => {
  const [isOpen, setIsOpen] = useState(false);
  const headingId = useId();
  const contentId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="mt-8 rounded-xl border bg-card text-sm"
    >
      <h2
        id={headingId}
        className={`bg-muted px-4 py-3 text-xl font-semibold ${isOpen ? 'rounded-t-xl border-b' : 'rounded-xl'}`}
      >
        <button
          type="button"
          className="flex w-full items-center justify-between"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setIsOpen(!isOpen)}
        >
          Impact of each expense
          <ChevronDownIcon
            className={`size-5 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      <div id={contentId}>{isOpen && <ImpactDetails />}</div>
    </section>
  );
};

export const ExpenseImpact = () => (
  <ForecastSlot placeholderClassName="mt-8 h-14">
    <ImpactSection />
  </ForecastSlot>
);
