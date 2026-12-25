export type Month = number;

// Not parsed with Date: it reads YYYY-MM-DD as UTC, which moves the 1st into the
// previous month in Canadian time zones.
export const parseMonth = (date: string): Month => {
  const match = /^(\d{4})-(\d{2})(-\d{2})?$/.exec(date);
  const month = Number(match?.[2]);
  if (!match || month < 1 || month > 12) {
    throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  }
  return Number(match[1]) * 12 + month - 1;
};

export const formatMonth = (month: Month): string =>
  `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;

export const isJanuary = (month: Month): boolean => month % 12 === 0;

export const completedPlanYears = (monthIndex: number): number =>
  Math.max(0, Math.floor((monthIndex - 1) / 12));

export const inTodaysDollars = (
  amount: number,
  yearsElapsed: number,
  inflation: number,
): number => amount / (1 + inflation) ** yearsElapsed;
