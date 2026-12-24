import { describe, expect, it } from 'vitest';
import { Accounts } from './accounts';
import { HOUSEHOLD, type Account, type Room, type TaxType } from './types';

const holding = (owner: string, type: TaxType, balance: number): Account => ({
  owner,
  type,
  balance,
  monthlyContribution: 0,
});

const balances = (accounts: Accounts) =>
  Object.fromEntries(
    accounts.snapshot().map((a) => [`${a.owner} ${a.type}`, a.balance]),
  );

const NO_TAX = { 'tax-free': 0, 'tax-deferred': 0, taxable: 0 };

describe('deposits', () => {
  const withRoom = (...room: Room[]) => new Accounts([], room, 0);

  it('sends anything over the room to the same person’s taxable account', () => {
    const accounts = withRoom(
      { owner: 'S', type: 'tax-free', available: 1000 },
      { owner: 'S', type: 'tax-deferred', available: 9999 },
    );
    expect(accounts.deposit('S', 'tax-free', 3000)).toBe(1000);
    expect(balances(accounts)).toEqual({
      'S tax-free': 1000,
      'S taxable': 2000,
    });
  });

  it('carries unused room forward and adds new room', () => {
    const accounts = withRoom({
      owner: 'S',
      type: 'tax-free',
      available: 1000,
    });
    accounts.deposit('S', 'tax-free', 400);
    accounts.addRoom(() => 500);
    accounts.deposit('S', 'tax-free', 2000);
    expect(balances(accounts)).toEqual({
      'S tax-free': 1500,
      'S taxable': 900,
    });
  });

  it('does not cap a person with no room set', () => {
    const accounts = withRoom({ owner: 'D', type: 'tax-free', available: 0 });
    accounts.deposit('S', 'tax-free', 5000);
    expect(balances(accounts)).toEqual({ 'S tax-free': 5000 });
  });

  it('fills anyone’s room with household money, then taxable', () => {
    const accounts = withRoom(
      { owner: 'S', type: 'tax-free', available: 7000 },
      { owner: 'D', type: 'tax-free', available: 3000 },
    );
    accounts.deposit(HOUSEHOLD, 'tax-free', 30000);
    expect(balances(accounts)).toEqual({
      'S tax-free': 7000,
      'D tax-free': 3000,
      'household taxable': 20000,
    });
  });

  it('measures room in dollars of its own time', () => {
    const accounts = new Accounts(
      [],
      [{ owner: 'S', type: 'tax-free', available: 1100 }],
      0.1,
    );
    accounts.startMonth(1);
    accounts.deposit('S', 'tax-free', 1500);
    expect(balances(accounts)).toEqual({
      'S tax-free': expect.closeTo(1000),
      'S taxable': expect.closeTo(500),
    });
  });
});

describe('withdrawals', () => {
  it('drains taxable, then tax-free, then tax-deferred', () => {
    const accounts = new Accounts(
      [
        holding('S', 'tax-deferred', 100),
        holding('S', 'tax-free', 100),
        holding('S', 'taxable', 100),
      ],
      [],
      0,
    );
    expect(accounts.withdraw(150, NO_TAX).usedTaxDeferred).toBe(false);
    expect(balances(accounts)).toEqual({
      'S taxable': 0,
      'S tax-free': 50,
      'S tax-deferred': 100,
    });
    expect(accounts.withdraw(200, NO_TAX)).toEqual({
      unmet: 50,
      usedTaxDeferred: true,
    });
  });

  it('shares a withdrawal between people by balance and covers its tax', () => {
    const accounts = new Accounts(
      [holding('S', 'tax-deferred', 3000), holding('D', 'tax-deferred', 1000)],
      [],
      0,
    );
    accounts.withdraw(740, { ...NO_TAX, 'tax-deferred': 0.26 });
    expect(accounts.snapshot()).toMatchObject([
      { owner: 'S', withdrawn: 750, tax: 195 },
      { owner: 'D', withdrawn: 250, tax: 65 },
    ]);
  });
});
