// Months since year 0, so months can be compared and subtracted directly.
export type Month = number;

// Reads the text of a YYYY-MM or YYYY-MM-DD date. Going through Date would parse
// it as UTC and move the 1st into the previous month in Canadian time zones.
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

// Raises and inflation step once a year, counted from the start of the plan.
export const wholeYearsElapsed = (monthIndex: number): number =>
  Math.max(0, Math.floor((monthIndex - 1) / 12));

export const inTodaysDollars = (
  amount: number,
  yearsElapsed: number,
  inflation: number,
): number => amount / (1 + inflation) ** yearsElapsed;
