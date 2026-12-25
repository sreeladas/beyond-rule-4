import { z } from 'zod';
import type {
  HouseholdPerson,
  PlanChange,
  SavedPlan,
  Settings,
} from './savedPlan';

const OLD_DEFAULT_RETIREMENT_AGE = 60;

const MONTH_CHOICES = new Map<string, Settings['monthsToAverage']>([
  ['all', 'all'],
  ['allTrim', 'all-complete'],
  ['yr', 'last-year'],
  ['12', 'last-12'],
  ['ytd', 'year-to-date'],
  ['curr', 'current'],
]);

const birthdateSchema = z.object({
  year: z.number(),
  month: z.number(),
  day: z.number(),
});

const amount = z.coerce.number().catch(0);

const oldEventSchema = z.object({
  name: z.string().catch(''),
  startDate: z.iso.date(),
  endDate: z.iso.date().optional().catch(undefined),
  monthlyAdjustment: amount,
  fixedPayment: z.boolean().catch(false),
  retiringOwner: z.string().optional().catch(undefined),
  expenseAdjustment: amount,
  netWorthAdjustment: amount,
  state: z.enum(['enabled', 'disabled', 'compare']).catch('enabled'),
});
type OldEvent = z.infer<typeof oldEventSchema>;

const NEW_STATES = {
  enabled: 'on',
  disabled: 'off',
  compare: 'compare',
} as const;

const readText = (key: string) => localStorage.getItem(key) ?? undefined;

const readNumber = (key: string) => {
  const value = Number.parseFloat(readText(key) ?? '');
  return Number.isFinite(value) ? value : undefined;
};

const readJson = (key: string): unknown => {
  try {
    return JSON.parse(readText(key) ?? '');
  } catch {
    return undefined;
  }
};

const isoDate = (year: number, month: number, day: number) =>
  [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');

function readUnnamedPerson(): HouseholdPerson[] {
  const { data: born } = birthdateSchema.safeParse(readJson('ff-birthdate'));
  if (!born) return [];
  const birthdate = isoDate(born.year, born.month, born.day);
  if (!z.iso.date().safeParse(birthdate).success) return [];

  const age = readNumber('ff-retirement-age') || OLD_DEFAULT_RETIREMENT_AGE;
  const retirementMonth =
    born.year * 12 + born.month - 1 + Math.round(age * 12);
  const retirementDate = isoDate(
    Math.floor(retirementMonth / 12),
    (retirementMonth % 12) + 1,
    1,
  );
  return [{ name: '', birthdate, retirementDate }];
}

function readOldEvents(): OldEvent[] {
  const rows = readJson('ff-contribution-adjustments');
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => oldEventSchema.safeParse(row).data ?? []);
}

const retiringPeople = (events: OldEvent[]): HouseholdPerson[] =>
  events.flatMap(({ retiringOwner, startDate }) =>
    retiringOwner ? [{ name: retiringOwner, retirementDate: startDate }] : [],
  );

const onlyRetiresSomeone = (event: OldEvent) =>
  event.retiringOwner &&
  !event.monthlyAdjustment &&
  !event.expenseAdjustment &&
  !event.netWorthAdjustment;

const toPlanChange = (event: OldEvent, index: number): PlanChange => ({
  id: `imported-${index + 1}`,
  name: event.name,
  startDate: event.startDate,
  endDate: event.endDate,
  monthlySavingChange: event.monthlyAdjustment,
  fixedPayment: event.fixedPayment,
  annualSpendingChange: event.expenseAdjustment,
  oneTimeAmount: event.netWorthAdjustment,
  state: NEW_STATES[event.state],
});

export function importOldSettings(defaults: SavedPlan): SavedPlan {
  const { settings } = defaults;
  const events = readOldEvents();
  const namedPeople = retiringPeople(events);

  return {
    ...defaults,
    settings: {
      withdrawalRatePercent:
        readNumber('ff-safe-withdrawal-rate') || settings.withdrawalRatePercent,
      annualReturnPercent:
        readNumber('ff-expect-annual-growth-rate') ||
        settings.annualReturnPercent,
      inflationPercent:
        readNumber('ff-inflation-rate') ?? settings.inflationPercent,
      contributionGrowthPercent:
        readNumber('ff-contribution-growth-rate') ??
        settings.contributionGrowthPercent,
      spendingBufferPercent: settings.spendingBufferPercent,
      currency: readText('ff-currency'),
      budgetId: readText('ff-selected-budget'),
      monthsToAverage:
        MONTH_CHOICES.get(readText('ff-quick-months') ?? '') ??
        settings.monthsToAverage,
      includeHiddenCategories: !!readText('ff-include-hidden-ynab-categories'),
    },
    people: namedPeople.length > 0 ? namedPeople : readUnnamedPerson(),
    planChanges: events
      .filter((e) => !onlyRetiresSomeone(e))
      .map(toPlanChange),
    tourSeen: readText('onboardingComplete') === 'true',
  };
}
