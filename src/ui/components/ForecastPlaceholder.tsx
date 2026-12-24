import { usePlan } from '../state/usePlan';

export const ForecastPlaceholder = ({ className }: { className: string }) => {
  const { token, snapshot, settings } = usePlan();
  if (!token || snapshot || !settings.budgetId) return null;

  return <div aria-hidden className={`rounded-xl bg-muted ${className}`} />;
};
