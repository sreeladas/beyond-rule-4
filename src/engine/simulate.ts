import { Accounts } from './accounts';
import { isJanuary, completedPlanYears, type Month } from './month';
import type { ReturnPath } from './returns';
import { planSaving, retiredOwners, type SavingPlan } from './saving';
import { livingCostRates, oneTimeRates } from './tax';
import {
  HOUSEHOLD,
  type EngineEvent,
  type EngineInput,
  type MonthRow,
  type Room,
  type Simulation,
  type Warning,
} from './types';

const INCOME_ROOM_SHARE = 0.18;

type OneTimeEvent = Extract<EngineEvent, { kind: 'one-time' }>;

const newRoom = (
  input: EngineInput,
  room: Room,
  month: Month,
  yearsElapsed: number,
): number => {
  const income = input.people.find((p) => p.id === room.owner)?.annualIncome;
  if (room.type !== 'tax-deferred' || !income) {
    return room.addedPerYear ?? 0;
  }
  if (retiredOwners(input, month).has(room.owner)) {
    return 0;
  }
  const earned =
    INCOME_ROOM_SHARE * income * (1 + input.contributionGrowth) ** yearsElapsed;
  return Math.min(earned, room.addedPerYear ?? Infinity);
};

const applyOneTime = (
  input: EngineInput,
  accounts: Accounts,
  event: OneTimeEvent,
): Warning[] => {
  if (event.amount >= 0) {
    const { owner, type } = event.into ?? {
      owner: HOUSEHOLD,
      type: 'taxable' as const,
    };
    const landed = accounts.depositOverflowingToTaxable(
      owner,
      type,
      event.amount,
    );
    if (type === 'tax-deferred') {
      accounts.depositOverflowingToTaxable(
        owner,
        'tax-free',
        landed * input.tax.marginalRateOnTaxDeferredDeductions,
      );
    }
    return [];
  }
  const { unmet, usedTaxDeferred } = accounts.withdrawCoveringTax(
    -event.amount,
    oneTimeRates(input.tax),
  );
  return [
    ...(usedTaxDeferred
      ? [{ eventId: event.id, kind: 'uses-tax-deferred' as const }]
      : []),
    ...(unmet > 0
      ? [{ eventId: event.id, kind: 'not-enough-money' as const }]
      : []),
  ];
};

const toRow = (
  input: EngineInput,
  month: Month,
  accounts: Accounts,
  plan?: SavingPlan,
  unmetSpending = 0,
): MonthRow => {
  const rates = livingCostRates(input.tax);
  const snapshot = accounts.snapshot();
  return {
    month,
    total: snapshot.reduce((sum, a) => sum + a.balance, 0),
    afterTax: snapshot.reduce(
      (sum, a) => sum + a.balance * (1 - rates[a.type]),
      0,
    ),
    accounts: snapshot,
    takeHomeSum: plan?.takeHomeSum,
    unmetSpending,
  };
};

export const simulate = (
  input: EngineInput,
  returns: ReturnPath,
): Simulation => {
  const accounts = new Accounts(input.accounts, input.room, input.inflation);
  const warnings: Warning[] = [];
  const applyOneTimeEventsDated = (month: Month) => {
    for (const event of input.events) {
      if (event.kind === 'one-time' && event.month === month) {
        warnings.push(...applyOneTime(input, accounts, event));
      }
    }
  };

  applyOneTimeEventsDated(input.startMonth);
  const rows = [toRow(input, input.startMonth, accounts)];

  for (let index = 1; index <= input.months; index++) {
    const month = input.startMonth + index;
    const yearsElapsed = completedPlanYears(index);
    accounts.startMonth(yearsElapsed);
    if (isJanuary(month)) {
      accounts.addRoom((room) => newRoom(input, room, month, yearsElapsed));
    }

    const plan = planSaving(input, month, yearsElapsed);
    for (const { owner, type, amount } of plan.deposits) {
      accounts.depositOverflowingToTaxable(owner, type, amount);
    }
    const { unmet } = accounts.withdrawCoveringTax(
      plan.neededFromSavings,
      livingCostRates(input.tax),
    );
    applyOneTimeEventsDated(month);

    const factor = returns.monthlyRealGrowthFactors[index - 1];
    if (factor === undefined) {
      throw new Error(
        `Return path "${returns.label}" ends before ${input.months} months`,
      );
    }
    accounts.grow(factor);
    rows.push(toRow(input, month, accounts, plan, unmet));
  }
  return { rows, warnings };
};
