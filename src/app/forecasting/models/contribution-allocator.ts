// Allocates a forward contribution stream across tax-free / tax-deferred /
// taxable, honoring per-person, point-in-time contribution room that grows each
// year by a rule. When a (person, type) cell's room is exhausted, that stream's
// excess overflows to TAXABLE only — there is no cascade between tax-advantaged
// types. The output is the realized terminal portfolio split, used to derive the
// FI-number tax multiplier. The single-pool growth in Forecast is unaffected;
// this only shapes the tax ratios.

export type TaxAdvantagedType = 'tax-free' | 'tax-deferred';
export type ContributionTaxType = TaxAdvantagedType | 'taxable';

// Contribution room for one (person, type) cell. `startingRoom` is the total
// accumulated room available now; each following year adds a fixed dollar
// amount (`annualGrowth`). Room available at year Y = startingRoom +
// (Y - 1) * annualGrowth, with unused room carrying forward.
export interface RoomCell {
  ownerCode: string;
  type: TaxAdvantagedType;
  startingRoom: number; // total accumulated room available now
  annualGrowth: number; // dollars of new room added each following year
}

export interface ContributionStream {
  ownerCode: string;
  type: ContributionTaxType;
  annualContribution: number; // nominal, at year 0
}

export interface TerminalSplit {
  taxFree: number;
  taxDeferred: number;
  taxable: number;
}

export interface TaxRatios {
  taxFreeRatio: number;
  taxDeferredRatio: number;
  investmentIncomeRatio: number;
}

const cellKey = (ownerCode: string, type: TaxAdvantagedType): string =>
  `${ownerCode}::${type}`;

export class ContributionAllocator {
  private readonly remainingRoom = new Map<string, number>();
  private readonly annualGrowth = new Map<string, number>();
  private readonly split: TerminalSplit;
  private currentYear = 0;
  private lastFundedRatios: TaxRatios | null = null;

  // `startingBalances` seed the terminal split with dollars already sitting in
  // each wrapper today (not subject to room). Cells with no entry are UNCAPPED:
  // their streams always land fully in their own type and never overflow.
  constructor(
    cells: RoomCell[],
    startingBalances?: Partial<TerminalSplit>,
    private readonly annualReturnRate = 0,
  ) {
    this.split = {
      taxFree: startingBalances?.taxFree ?? 0,
      taxDeferred: startingBalances?.taxDeferred ?? 0,
      taxable: startingBalances?.taxable ?? 0,
    };
    for (const cell of cells) {
      const k = cellKey(cell.ownerCode, cell.type);
      this.remainingRoom.set(k, cell.startingRoom);
      this.annualGrowth.set(k, cell.annualGrowth);
    }
  }

  // Year 1 draws against the accumulated starting room. Entering year Y >= 2,
  // each cell gains a flat annualGrowth of new room; unused room carries
  // forward.
  advanceTo(year: number): void {
    while (this.currentYear < year) {
      this.currentYear++;
      if (this.currentYear < 2) {
        continue;
      }
      this.split.taxFree *= 1 + this.annualReturnRate;
      this.split.taxDeferred *= 1 + this.annualReturnRate;
      this.split.taxable *= 1 + this.annualReturnRate;
      for (const [k, growth] of this.annualGrowth) {
        this.remainingRoom.set(k, (this.remainingRoom.get(k) ?? 0) + growth);
      }
    }
  }

  allocate(year: number, stream: ContributionStream): void {
    if (stream.annualContribution <= 0) {
      return;
    }
    this.advanceTo(year);

    if (stream.type === 'taxable') {
      this.split.taxable += stream.annualContribution;
      return;
    }

    const k = cellKey(stream.ownerCode, stream.type);
    if (!this.remainingRoom.has(k)) {
      this.addToType(stream.type, stream.annualContribution); // uncapped
      return;
    }

    const room = this.remainingRoom.get(k);
    const used = Math.min(room, stream.annualContribution);
    this.remainingRoom.set(k, room - used);
    this.addToType(stream.type, used);

    const overflow = stream.annualContribution - used;
    if (overflow > 0) {
      this.split.taxable += overflow;
    }
  }

  // Move a one-time net-worth amount at the current point in the projection.
  // Positive = a withdrawal draining accessible buckets first (taxable ->
  // tax-free -> tax-deferred); negative = a deposit (windfall) landing in
  // taxable. Called from the year loop so it sees the balances built up by every
  // contribution allocated so far — i.e. "as of the withdrawal date". With
  // `taxRates`, a withdrawal is spending money: each bucket is drained by enough
  // extra to cover its own tax.
  reshape(amount: number, taxRates: Partial<TerminalSplit> = {}): void {
    if (amount < 0) {
      this.split.taxable += -amount;
      return;
    }
    this.lastFundedRatios = this.getRatios();
    let remaining = amount;
    const order: (keyof TerminalSplit)[] = ['taxable', 'taxFree', 'taxDeferred'];
    for (const bucket of order) {
      if (remaining <= 0) {
        break;
      }
      const keptAfterTax = 1 - (taxRates[bucket] ?? 0);
      const take = Math.min(this.split[bucket], remaining / keptAfterTax);
      this.split[bucket] -= take;
      remaining -= take * keptAfterTax;
    }
    // Any shortfall beyond the drained buckets is dropped — you cannot pull out
    // what is not there.
  }

  // Fills any household member's tax-free room, then overflows to taxable. With
  // no tax-free room configured at all, tax-free is uncapped like other cells.
  allocateHousehold(year: number, amount: number): void {
    if (amount <= 0) {
      return;
    }
    this.advanceTo(year);
    const taxFreeKeys = [...this.remainingRoom.keys()].filter((k) =>
      k.endsWith('::tax-free'),
    );
    if (taxFreeKeys.length === 0) {
      this.split.taxFree += amount;
      return;
    }
    let remaining = amount;
    for (const k of taxFreeKeys) {
      const used = Math.min(this.remainingRoom.get(k), remaining);
      this.remainingRoom.set(k, this.remainingRoom.get(k) - used);
      this.split.taxFree += used;
      remaining -= used;
    }
    this.split.taxable += remaining;
  }

  private addToType(type: TaxAdvantagedType, amount: number): void {
    if (type === 'tax-free') {
      this.split.taxFree += amount;
    } else {
      this.split.taxDeferred += amount;
    }
  }

  getSplit(): TerminalSplit {
    return { ...this.split };
  }

  // Once withdrawals empty every bucket, the mix just before that still describes
  // how the money was taxed. Null only when there was never any money.
  getRatios(): TaxRatios | null {
    const total =
      this.split.taxFree + this.split.taxDeferred + this.split.taxable;
    if (total <= 0) {
      return this.lastFundedRatios;
    }
    return {
      taxFreeRatio: this.split.taxFree / total,
      taxDeferredRatio: this.split.taxDeferred / total,
      investmentIncomeRatio: this.split.taxable / total,
    };
  }
}

// A dated one-time net-worth move, in today's dollars. `year` is whole years
// from now (0 = now). Positive amount = withdrawal (down payment); negative =
// deposit (windfall). Applied after that year's contributions, so it reshapes
// the split as of its date.
export interface DatedReshape {
  year: number;
  amount: number;
}

export interface TerminalSplitOptions {
  cells: RoomCell[];
  streams: ContributionStream[];
  startingBalances?: Partial<TerminalSplit>;
  years: number; // whole contribution years to retirement
  contributionGrowthRate?: number; // ongoing nominal raise on contributions
  // Dated net-worth moves stacked in time order against the evolving split.
  reshapes?: DatedReshape[];
  retirements?: Retirement[];
  householdAdjustments?: HouseholdAdjustment[];
  // Everyone whose retirement ends household saving once all have retired;
  // defaults to the owners of the streams and take-home pay.
  owners?: string[];
  annualTakeHomeByOwner?: Record<string, number>;
  annualCosts?: number;
  costAdjustments?: CostAdjustment[];
  inflationRate?: number;
  taxDeferredCashRate?: number;
  withdrawalTaxRates?: Partial<TerminalSplit>;
  annualReturnRate?: number; // nominal
}

// A dated monthly contribution adjustment with no owner, in today's dollars per
// year unless fixedPayment (nominal). Active for years after startYear through endYear (open-ended when
// absent).
export interface HouseholdAdjustment {
  startYear: number;
  endYear?: number;
  annualContribution: number;
  fixedPayment?: boolean;
}

// Today's dollars; active for years after startYear.
export interface CostAdjustment {
  startYear: number;
  annualAmount: number;
}

export interface Retirement {
  ownerCode: string;
  year: number;
}

// Mirrors Forecast's retirement phase: retired owners stop; working owners with
// take-home keep their tax-deferred (payroll) streams and replace the rest with
// their share of take-home minus costs; those without keep saving as today. A
// shortfall first shrinks payroll streams; the rest is returned as `shortfall`,
// in after-tax dollars. Once everyone has retired, all costs are shortfall.
function streamsForYear(
  opts: TerminalSplitOptions,
  year: number,
  growthMultiplier: number,
): { streams: ContributionStream[]; shortfall: number } {
  const grow = (stream: ContributionStream): ContributionStream => ({
    ...stream,
    annualContribution: stream.annualContribution * growthMultiplier,
  });
  const retired = new Set(
    (opts.retirements ?? [])
      .filter((r) => r.year < year)
      .map((r) => r.ownerCode),
  );
  if (retired.size === 0) {
    return { streams: opts.streams.map(grow), shortfall: 0 };
  }

  const takeHome = opts.annualTakeHomeByOwner ?? {};
  const realCosts = (opts.costAdjustments ?? [])
    .filter((c) => c.startYear < year)
    .reduce((sum, c) => sum + c.annualAmount, opts.annualCosts ?? 0);
  const costs =
    realCosts * Math.pow(1 + (opts.inflationRate ?? 0), year - 1);
  const owners = opts.owners ?? [
    ...opts.streams.map((s) => s.ownerCode),
    ...Object.keys(takeHome),
  ];
  if (owners.every((owner) => retired.has(owner))) {
    return { streams: [], shortfall: costs };
  }

  const isPayroll = (s: ContributionStream) => s.type === 'tax-deferred';
  const working = opts.streams.filter((s) => !retired.has(s.ownerCode));
  const keepSaving = working.filter((s) => !(s.ownerCode in takeHome)).map(grow);
  const workingOwners = Object.keys(takeHome).filter((o) => !retired.has(o));
  if (workingOwners.length === 0) {
    return { streams: keepSaving, shortfall: 0 };
  }
  const payroll = working
    .filter((s) => s.ownerCode in takeHome && isPayroll(s))
    .map(grow);
  const totalTakeHome = workingOwners.reduce(
    (sum, owner) => sum + takeHome[owner] * growthMultiplier,
    0,
  );
  const surplus = totalTakeHome - costs;
  if (surplus <= 0) {
    const cashRate = opts.taxDeferredCashRate ?? 1;
    const payrollCash =
      payroll.reduce((sum, s) => sum + s.annualContribution, 0) * cashRate;
    return {
      streams: [...keepSaving, ...redirectPayroll(payroll, -surplus, cashRate)],
      shortfall: Math.max(0, -surplus - payrollCash),
    };
  }

  const result = [...keepSaving, ...payroll];

  for (const owner of workingOwners) {
    const ownerSurplus =
      (surplus * takeHome[owner] * growthMultiplier) / totalTakeHome;
    const bankStreams = working.filter(
      (s) => s.ownerCode === owner && !isPayroll(s),
    );
    const bankTotal = bankStreams.reduce(
      (sum, s) => sum + s.annualContribution,
      0,
    );
    if (bankTotal <= 0) {
      result.push({
        ownerCode: owner,
        type: 'taxable',
        annualContribution: ownerSurplus,
      });
      continue;
    }
    for (const stream of bankStreams) {
      result.push({
        ...stream,
        annualContribution:
          (ownerSurplus * stream.annualContribution) / bankTotal,
      });
    }
  }
  return { streams: result, shortfall: 0 };
}

function redirectPayroll(
  payroll: ContributionStream[],
  shortfall: number,
  taxDeferredCashRate: number,
): ContributionStream[] {
  const total = payroll.reduce((sum, s) => sum + s.annualContribution, 0);
  if (total <= 0) {
    return payroll;
  }
  const keptShare =
    1 - Math.min(total, shortfall / taxDeferredCashRate) / total;
  return payroll.map((s) => ({
    ...s,
    annualContribution: s.annualContribution * keptShare,
  }));
}

// Net of all active household adjustments, in that year's nominal dollars.
const householdContributionForYear = (
  opts: TerminalSplitOptions,
  year: number,
): number => {
  const inflator = Math.pow(1 + (opts.inflationRate ?? 0), year - 1);
  return (opts.householdAdjustments ?? [])
    .filter(
      (a) =>
        a.startYear < year && (a.endYear === undefined || year <= a.endYear),
    )
    .reduce(
      (sum, a) => sum + a.annualContribution * (a.fixedPayment ? 1 : inflator),
      0,
    );
};

// Saving less cuts the most accessible contributions first, in the same order
// withdrawals drain balances. `uncovered` is what no contribution could absorb.
const trimStreams = (
  streams: ContributionStream[],
  reduction: number,
): { streams: ContributionStream[]; uncovered: number } => {
  const order: ContributionTaxType[] = ['taxable', 'tax-free', 'tax-deferred'];
  let uncovered = reduction;
  const trimmedByType = order.map((type) => {
    const ofType = streams.filter((s) => s.type === type);
    const total = ofType.reduce((sum, s) => sum + s.annualContribution, 0);
    const cut = Math.min(total, uncovered);
    uncovered -= cut;
    return cut > 0
      ? ofType.map((s) => ({
          ...s,
          annualContribution: s.annualContribution * (1 - cut / total),
        }))
      : ofType;
  });
  const trimmed = trimmedByType.reduce((all, group) => [...all, ...group], []);
  return { streams: trimmed, uncovered };
};

// Runs the allocator forward to retirement and returns the realized tax ratios.
// Approximates the fiNumber fixed point by evaluating the split at the
// retirement horizon (a fixed number of years), rather than iterating on the
// FI date. Balances compound yearly, so money invested today outweighs a later
// contribution of the same size.
export function computeTerminalTaxRatios(
  opts: TerminalSplitOptions,
): TaxRatios | null {
  const { allocator, applyReshapesThrough } = runProjection(
    opts,
    Math.max(0, Math.floor(opts.years)),
  );
  applyReshapesThrough(Infinity); // anything dated past the horizon
  return allocator.getRatios();
}

// Taxable + tax-free balance (nominal) `year` years from now, pro-rating the
// contributions and returns of a partial year.
export const projectAccessibleBalance = (
  opts: TerminalSplitOptions,
  year: number,
): number => {
  const wholeYears = Math.max(0, Math.floor(year));
  const reshapes = (opts.reshapes ?? []).filter((r) => r.year <= wholeYears);
  const accessibleAt = (untilYear: number): number => {
    const { allocator } = runProjection({ ...opts, reshapes }, untilYear);
    const split = allocator.getSplit();
    return split.taxFree + split.taxable;
  };
  const start = accessibleAt(wholeYears);
  const partialYear = Math.max(0, year - wholeYears);
  return partialYear > 0
    ? start + (accessibleAt(wholeYears + 1) - start) * partialYear
    : start;
};

const runProjection = (opts: TerminalSplitOptions, untilYear: number) => {
  const allocator = new ContributionAllocator(
    opts.cells,
    opts.startingBalances,
    opts.annualReturnRate,
  );
  const growth = opts.contributionGrowthRate ?? 0;
  const inflation = opts.inflationRate ?? 0;

  // Withdrawals stack in time order; each is applied after the contributions of
  // its year, so it drains the balance that has actually accrued by then.
  const reshapes = (opts.reshapes ?? [])
    .slice()
    .sort((a, b) => a.year - b.year);
  let ri = 0;
  const applyReshapesThrough = (year: number): void => {
    while (ri < reshapes.length && reshapes[ri].year <= year) {
      const { amount, year: reshapeYear } = reshapes[ri];
      allocator.reshape(amount * Math.pow(1 + inflation, reshapeYear));
      ri++;
    }
  };

  applyReshapesThrough(0); // moves dated now, before any contributions
  for (let year = 1; year <= untilYear; year++) {
    allocator.advanceTo(year);
    const growthMultiplier = Math.pow(1 + growth, year - 1);
    const household = householdContributionForYear(opts, year);
    const saving = streamsForYear(opts, year, growthMultiplier);
    const extraSaving = Math.max(0, household - saving.shortfall);
    const spending = Math.max(0, saving.shortfall - Math.max(0, household));
    const { streams, uncovered } = trimStreams(
      saving.streams,
      spending + Math.max(0, -household),
    );
    const taxedWithdrawal = Math.min(uncovered, spending);
    for (const stream of streams) {
      allocator.allocate(year, stream);
    }
    allocator.allocateHousehold(year, extraSaving);
    allocator.reshape(taxedWithdrawal, opts.withdrawalTaxRates);
    allocator.reshape(uncovered - taxedWithdrawal);
    applyReshapesThrough(year);
  }
  return { allocator, applyReshapesThrough };
};
