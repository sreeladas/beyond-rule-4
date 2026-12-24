import { parseMonth } from './month';
import { DEFAULT_TAX_RATES } from './tax';
import type { EngineInput } from './types';

export const START = parseMonth('2026-12');

export const testInput = (
  overrides: Partial<EngineInput> = {},
): EngineInput => ({
  startMonth: START,
  months: 120,
  people: [],
  accounts: [],
  room: [],
  annualSpending: 40000,
  contributionGrowth: 0,
  inflation: 0,
  withdrawalRate: 0.04,
  spendingBuffer: 0,
  tax: DEFAULT_TAX_RATES,
  events: [],
  ...overrides,
});
