import { Suspense, type ReactNode } from 'react';
import { usePlan } from '../state/usePlan';

interface ForecastSlotProps {
  placeholderClassName: string;
  children: ReactNode;
}

export const ForecastSlot = ({
  placeholderClassName,
  children,
}: ForecastSlotProps) => {
  const { forecast, isBudgetLoading } = usePlan();
  const placeholder = (
    <div aria-hidden className={`rounded-xl bg-muted ${placeholderClassName}`} />
  );
  if (forecast) return <Suspense fallback={placeholder}>{children}</Suspense>;
  return isBudgetLoading ? placeholder : null;
};
