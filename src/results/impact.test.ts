import { expect, it } from 'vitest';
import { steadyReturn } from '../engine/returns';
import { START, testInput } from '../engine/testInput';
import { HORIZON_MONTHS } from './fi';
import {
  impactOfCuttingEach,
  monthsLaterIfSpendingMoreAndSavingTheSame,
  type CutEffect,
} from './impact';

const returns = steadyReturn('expected', 0.07, HORIZON_MONTHS);
const RETIREMENT = START + 360;

const saverWith = (balance: number, monthlyContribution = 2000) =>
  testInput({
    months: HORIZON_MONTHS,
    accounts: [{ owner: 'S', type: 'tax-free', balance, monthlyContribution }],
  });

const cut = (name: string, monthlyAmount: number) => ({
  id: name,
  name,
  monthlyAmount,
});

const monthsSooner = (effect: CutEffect | undefined) =>
  effect?.kind === 'sooner' ? effect.months : undefined;

it('lists the cuts that bring FI and Coast FI soonest first', () => {
  const [rent, phone] = impactOfCuttingEach(
    saverWith(100000),
    [cut('Phone', 200), cut('Rent', 800)],
    returns,
    RETIREMENT,
  );
  expect([rent!.name, phone!.name]).toEqual(['Rent', 'Phone']);
  for (const goal of ['onFi', 'onCoast'] as const) {
    expect(monthsSooner(phone![goal])).toBeGreaterThan(0);
    expect(monthsSooner(rent![goal])).toBeGreaterThan(
      monthsSooner(phone![goal])!,
    );
  }
});

it('says when a cut brings an unreachable goal into reach', () => {
  const [rent, phone] = impactOfCuttingEach(
    saverWith(0, 0),
    [cut('Phone', 1), cut('Rent', 1500)],
    returns,
    RETIREMENT,
  );
  expect(rent!.onFi.kind).toBe('now-in-reach');
  expect(phone!.onFi.kind).toBe('out-of-reach');
});

it('does not credit a cut for a goal that is already reached', () => {
  const [rent] = impactOfCuttingEach(
    saverWith(500000),
    [cut('Rent', 800)],
    returns,
    RETIREMENT,
  );
  expect(rent!.onCoast?.kind).toBe('already-reached');
  expect(rent!.onFi.kind).toBe('sooner');
});

it('pushes FI later the more is spent', () => {
  const monthsLater = (amount: number) =>
    monthsLaterIfSpendingMoreAndSavingTheSame(
      saverWith(100000),
      amount,
      returns,
    )!;
  expect(monthsLater(250)).toBeGreaterThan(0);
  expect(monthsLater(1000)).toBeGreaterThan(monthsLater(250));
});
