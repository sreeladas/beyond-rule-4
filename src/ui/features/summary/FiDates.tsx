import type { Month } from '../../../engine/month';
import { formatReachedMonth } from '../../format/dates';
import { usePlan } from '../../state/usePlan';

const FiDate = ({ name, month }: { name: string; month: Month | null }) => (
  <div>
    <dt className="text-sm text-muted-foreground">{name}</dt>
    <dd className="text-3xl font-semibold">{formatReachedMonth(month)}</dd>
  </div>
);

export const FiDates = () => {
  const { fiDates } = usePlan();
  if (!fiDates) return null;

  return (
    <dl className="mt-8 grid gap-6 sm:grid-cols-2">
      <FiDate name="Full FI" month={fiDates.full} />
      <FiDate name="Lean FI" month={fiDates.lean} />
    </dl>
  );
};
