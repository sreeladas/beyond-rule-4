import type { Month } from './month';
import type { TaxRates } from './tax';

export type TaxType = 'tax-free' | 'tax-deferred' | 'taxable';
export type RegisteredType = Exclude<TaxType, 'taxable'>;

export const HOUSEHOLD = 'household';

export interface Person {
  id: string;
  monthlyTakeHome?: number;
  annualIncome?: number;
}

export interface Account {
  owner: string;
  type: TaxType;
  balance: number;
  monthlyContribution: number;
}

export interface Room {
  owner: string;
  type: RegisteredType;
  available: number;
  addedPerYear?: number;
}

export type EngineEvent =
  | { id: string; kind: 'retirement'; month: Month; owner: string }
  | {
      id: string;
      kind: 'monthly';
      month: Month;
      endsBefore?: Month;
      amount: number;
      fixedPayment: boolean;
    }
  | {
      id: string;
      kind: 'one-time';
      month: Month;
      amount: number;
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
  spendingBuffer: number;
  tax: TaxRates;
  events: EngineEvent[];
}

export interface AccountMonth {
  owner: string;
  type: TaxType;
  balance: number;
  deposited: number;
  withdrawnBeforeTax: number;
  taxPaid: number;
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
