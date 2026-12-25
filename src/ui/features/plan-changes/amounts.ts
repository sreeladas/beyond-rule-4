import type { PlanChange } from '../../../storage/savedPlan';

export const AMOUNTS = [
  {
    key: 'monthlySavingChange',
    label: 'Monthly saving',
    hint: 'Use a minus sign if you will save less.',
    unit: '/mo',
  },
  {
    key: 'annualSpendingChange',
    label: 'Yearly spending',
    hint: 'In today’s dollars. Use a minus sign if you will spend less.',
    unit: '/yr spending',
  },
  {
    key: 'oneTimeAmount',
    label: 'One-time amount',
    hint: 'Added to your savings. Use a minus sign for money you take out, such as a down payment.',
    unit: '',
  },
] as const;

export type AmountKey = (typeof AMOUNTS)[number]['key'];

export const displayName = ({ name }: PlanChange) => name || 'Unnamed change';
