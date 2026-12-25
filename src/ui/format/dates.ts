import { parseMonth, type Month } from '../../engine/month';
import { HORIZON_MONTHS } from '../../results/fi';

const monthAndYear = new Intl.DateTimeFormat('en-CA', {
  month: 'long',
  year: 'numeric',
});

export const formatMonth = (month: Month) =>
  monthAndYear.format(new Date(Math.floor(month / 12), month % 12));

export const formatYear = (month: Month) => String(Math.floor(month / 12));

const shortMonthAndYear = new Intl.DateTimeFormat('en-CA', {
  month: 'short',
  year: 'numeric',
});

export const formatShortMonth = (date: string) => {
  const month = parseMonth(date);
  return shortMonthAndYear.format(new Date(Math.floor(month / 12), month % 12));
};

export const formatReachedMonth = (month: Month | null) =>
  month === null
    ? `Not within ${HORIZON_MONTHS / 12} years`
    : formatMonth(month);

const count = (amount: number, unit: string) =>
  amount === 0 ? [] : [`${amount} ${unit}${amount === 1 ? '' : 's'}`];

export const formatDuration = (months: number) =>
  months === 0
    ? 'less than a month'
    : [
        ...count(Math.floor(months / 12), 'year'),
        ...count(months % 12, 'month'),
      ].join(' ');

export const todaysDate = () => {
  const now = new Date();
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
};
