import { z } from 'zod';
import { importOldSettings } from './oldSettings';

const PLAN_KEY = 'ff-plan';

const settingsSchema = z.object({
  withdrawalRatePercent: z.number().positive(),
  annualReturnPercent: z.number(),
  inflationPercent: z.number(),
  contributionGrowthPercent: z.number(),
  // Missing from plans saved before the buffer existed.
  spendingBufferPercent: z.number().nonnegative().default(0),
  currency: z.string().optional(),
  budgetId: z.string().optional(),
  monthsToAverage: z.enum([
    'all',
    'all-complete',
    'last-year',
    'last-12',
    'year-to-date',
    'current',
  ]),
  includeHiddenCategories: z.boolean(),
  theme: z.enum(['dark', 'light']).optional(),
});

const personSchema = z.object({
  name: z.string(),
  birthdate: z.iso.date().optional(),
  retirementDate: z.iso.date().optional(),
});

const planChangeSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date().optional(),
  monthlySavingChange: z.number(),
  fixedPayment: z.boolean(),
  annualSpendingChange: z.number(),
  oneTimeAmount: z.number(),
  state: z.enum(['on', 'off', 'compare']),
});

const savedPlanSchema = z.object({
  version: z.literal(1),
  settings: settingsSchema,
  people: z.array(personSchema),
  planChanges: z.array(planChangeSchema),
  tourSeen: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;
export type HouseholdPerson = z.infer<typeof personSchema>;
export type PlanChange = z.infer<typeof planChangeSchema>;
export type SavedPlan = z.infer<typeof savedPlanSchema>;

const DEFAULT_PLAN: SavedPlan = {
  version: 1,
  settings: {
    withdrawalRatePercent: 4,
    annualReturnPercent: 7,
    inflationPercent: 2.5,
    contributionGrowthPercent: 0,
    spendingBufferPercent: 0,
    monthsToAverage: 'last-12',
    includeHiddenCategories: false,
  },
  people: [],
  planChanges: [],
  tourSeen: false,
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export function loadPlan(): SavedPlan {
  const saved = localStorage.getItem(PLAN_KEY);
  if (saved === null) return importOldSettings(DEFAULT_PLAN);
  return savedPlanSchema.safeParse(parseJson(saved)).data ?? DEFAULT_PLAN;
}

export const savePlan = (plan: SavedPlan) =>
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
