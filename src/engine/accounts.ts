import { inTodaysDollars } from './month';
import type { WithdrawalRates } from './tax';
import {
  HOUSEHOLD,
  type Account,
  type AccountMonth,
  type RegisteredType,
  type Room,
  type TaxType,
} from './types';

export const WITHDRAWAL_ORDER: readonly TaxType[] = [
  'taxable',
  'tax-free',
  'tax-deferred',
];

export interface Withdrawal {
  unmet: number;
  usedTaxDeferred: boolean;
}

// Balances in today's dollars; room in dollars of its own time, because that is
// how contribution limits are set.
export class Accounts {
  private readonly accounts: AccountMonth[] = [];
  private readonly rooms: Room[];
  private yearsElapsed = 0;

  constructor(
    accounts: Account[],
    rooms: Room[],
    private readonly inflation: number,
  ) {
    for (const { owner, type, balance } of accounts) {
      this.account(owner, type).balance += balance;
    }
    this.rooms = rooms.map((room) => ({ ...room }));
  }

  startMonth(yearsElapsed: number): void {
    this.yearsElapsed = yearsElapsed;
    for (const account of this.accounts) {
      account.deposited = 0;
      account.withdrawn = 0;
      account.tax = 0;
    }
  }

  addRoom(amountFor: (room: Room) => number): void {
    for (const room of this.rooms) {
      room.available += amountFor(room);
    }
  }

  // Anything over the room goes to taxable, never to another registered type.
  // Returns how much landed in the type asked for.
  deposit(owner: string, type: TaxType, amount: number): number {
    if (type === 'taxable') {
      this.add(owner, type, amount);
      return amount;
    }
    const rooms = this.roomsFor(owner, type);
    if (rooms.length === 0) {
      this.add(owner, type, amount);
      return amount;
    }
    const yearsElapsed = this.yearsElapsed;
    let remaining = amount;
    for (const room of rooms) {
      const available = inTodaysDollars(
        room.available,
        yearsElapsed,
        this.inflation,
      );
      const used = Math.min(available, remaining);
      if (used <= 0) {
        continue;
      }
      room.available -= used * (room.available / available);
      this.add(room.owner, type, used);
      remaining -= used;
    }
    if (remaining > 0) {
      this.add(owner, 'taxable', remaining);
    }
    return amount - remaining;
  }

  // Takes enough extra from each account to cover the tax on it.
  withdraw(amount: number, rates: WithdrawalRates): Withdrawal {
    let unmet = amount;
    let usedTaxDeferred = false;
    for (const type of WITHDRAWAL_ORDER) {
      const funded = this.accounts.filter(
        (a) => a.type === type && a.balance > 0,
      );
      const pool = funded.reduce((sum, a) => sum + a.balance, 0);
      if (unmet <= 0 || pool <= 0) {
        continue;
      }
      const keptShare = 1 - rates[type];
      const taken = Math.min(pool, unmet / keptShare);
      for (const account of funded) {
        const share = taken * (account.balance / pool);
        account.balance -= share;
        account.withdrawn += share;
        account.tax += share * rates[type];
      }
      unmet = taken === pool ? unmet - taken * keptShare : 0;
      usedTaxDeferred ||= type === 'tax-deferred';
    }
    return { unmet: Math.max(0, unmet), usedTaxDeferred };
  }

  grow(factor: number): void {
    for (const account of this.accounts) {
      account.balance *= factor;
    }
  }

  snapshot(): AccountMonth[] {
    return this.accounts.map((account) => ({ ...account }));
  }

  private roomsFor(owner: string, type: RegisteredType): Room[] {
    return this.rooms.filter(
      (room) =>
        room.type === type && (owner === HOUSEHOLD || room.owner === owner),
    );
  }

  private add(owner: string, type: TaxType, amount: number): void {
    const account = this.account(owner, type);
    account.balance += amount;
    account.deposited += amount;
  }

  private account(owner: string, type: TaxType): AccountMonth {
    const existing = this.accounts.find(
      (a) => a.owner === owner && a.type === type,
    );
    if (existing) {
      return existing;
    }
    const created = {
      owner,
      type,
      balance: 0,
      deposited: 0,
      withdrawn: 0,
      tax: 0,
    };
    this.accounts.push(created);
    return created;
  }
}
