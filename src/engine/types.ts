import type { Month } from './month';
import type { TaxRates } from './tax';

export type TaxType = 'tax-free' | 'tax-deferred' | 'taxable';
export type RegisteredType = Exclude<TaxType, 'taxable'>;

// Owns money and contributions that belong to nobody in particular, such as a
// tagged budget category.
export const HOUSEHOLD = 'household';

export interface Person {
  id: string;
  // Net of tax and tax-deferred contributions. Zero when unknown, which means
  // the person keeps saving as before after someone else retires.
  monthlyTakeHome: number;
  annualIncome?: number;
}

export interface Account {
  owner: string;
  type: TaxType;
  balance: number;
  monthlyContribution: number;
}

// A person with no entry for a type is not capped.
export interface Room {
  owner: string;
  type: RegisteredType;
  available: number;
  // For a tax-deferred room whose owner has an income, this caps the
  // income-based amount. Otherwise it is the amount added.
  addedPerYear?: number;
}

export type EngineEvent =
  | { id: string; kind: 'retirement'; month: Month; owner: string }
  | {
      id: string;
      kind: 'monthly';
      month: Month;
      until?: Month; // first month it no longer applies
      amount: number;
      fixedPayment: boolean;
    }
  | {
      id: string;
      kind: 'one-time';
      month: Month;
      amount: number; // negative withdraws
      into?: { owner: string; type: TaxType };
    }
  | { id: string; kind: 'spending'; month: Month; annualAmount: number };

// Balances and spending are in today's dollars. Contributions, take-home pay,
// income, room and fixed payments are in dollars of their own time.
export interface EngineInput {
  startMonth: Month;
  months: number;
  people: Person[];
  accounts: Account[];
  room: Room[];
  annualSpending: number;
  contributionGrowth: number;
  inflation: number;
  withdrawalRate: number;
  tax: TaxRates;
  events: EngineEvent[];
}

export interface AccountMonth {
  owner: string;
  type: TaxType;
  balance: number;
  deposited: number;
  withdrawn: number; // includes tax
  tax: number;
}

export interface TakeHomeSum {
  takeHome: number;
  spending: number;
  taxDeferred: number;
}

export interface MonthRow {
  month: Month;
  total: number;
  afterTax: number;
  accounts: AccountMonth[];
  // The sum behind this month's saving once someone has retired and take-home
  // pay covers spending.
  takeHomeSum?: TakeHomeSum;
  unmetSpending: number;
}

export interface Warning {
  eventId: string;
  kind: 'uses-tax-deferred' | 'not-enough-money';
}

export interface Simulation {
  rows: MonthRow[];
  warnings: Warning[];
}
