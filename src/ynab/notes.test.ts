import { describe, expect, it } from 'vitest';
import { parseNote } from './notes';

describe('ff notes', () => {
  it('reads an account with a tax type, contribution, room and pay', () => {
    const note = `Opened at the branch downtown
      FF rrsp
      FF +m 1500 from 2024-01-01
      FF limit: 30,000 FF growth $32,490 FF income 95000.50
      FF takehome 6000`;

    expect(parseNote(note)).toEqual({
      taxType: 'tax-deferred',
      monthlyContribution: 1500,
      roomAvailable: 30000,
      roomAddedPerYear: 32490,
      annualIncome: 95000.5,
      monthlyTakeHome: 6000,
    });
  });

  it.each(['ff +m 1500', 'ff +m $1,500', 'ff +m +1500', 'ff+m1500'])(
    'reads "%s" as a monthly contribution',
    (note) => {
      expect(parseNote(note)).toEqual({ monthlyContribution: 1500 });
    },
  );

  it.each(['FF + 0', 'ff +0', 'ff c 0', 'ff contribution 0'])(
    'reads "%s" as the balance to count',
    (note) => {
      expect(parseNote(note)).toEqual({ balanceToCount: 0 });
    },
  );

  it('reads 401k as a tax type', () => {
    expect(parseNote('ff 401k').taxType).toBe('tax-deferred');
  });

  it('uses the given amount when a command has none', () => {
    expect(parseNote('ff fi ff lean 80', 120)).toMatchObject({
      fiSpending: 120,
      leanFiSpending: 80,
    });
  });

  it.each([
    'Coffee fund, payoff limit 30000',
    'br4 limit 30000',
    'ff limt 30000',
    'ff limit abc',
    'ff limit',
    'ff +tfsa 240',
    'limit 30000',
  ])('ignores "%s"', (note) => {
    expect(parseNote(note)).toEqual({});
  });

  it('needs its own ff for each command', () => {
    expect(parseNote('FF +m 1500 limit 30000')).toEqual({
      monthlyContribution: 1500,
    });
  });
});
