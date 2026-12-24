import { Component, Input, OnChanges } from '@angular/core';

import { CalculateInput } from '../../models/calculate-input.model';
import { Forecast } from '../../models/forecast.model';
import {
  adjustmentToEvent,
  applyEvents,
  toDatedReshapes,
  toRetirements,
  toHouseholdAdjustments,
  toCostAdjustments,
} from '../../models/scenario-event';
import { computeTerminalTaxRatios } from '../../models/contribution-allocator';
import { monthsBetween } from '../../utilities/date-utility';
import {
  extractMilestones,
  formatMonthYear,
  isSustained,
  Milestone,
  ScenarioMilestones,
} from '../milestone-utility';

// Shows the effect of the adjustments the user has flagged "Compare". The
// baseline is the enabled world (already baked into `calculateInput` / the
// `forecast` @Input by the ynab panel); the scenario re-runs that baseline with
// every compare row folded on top. So: none-of-compare vs all-of-compare.
@Component({
  selector: 'app-scenario-comparison',
  templateUrl: 'scenario-comparison.component.html',
  standalone: false,
})
export class ScenarioComparisonComponent implements OnChanges {
  @Input() calculateInput: CalculateInput;
  @Input() forecast: Forecast;

  baselineMilestones: ScenarioMilestones | null = null;
  scenarioMilestones: ScenarioMilestones | null = null;
  compareNames: string[] = [];
  deltaMonths: number | null = null;
  // False when the compare scenario never durably reaches FI: net worth is below
  // the FI number at the horizon, OR only crosses it in the final simulated month
  // (the cutoff), so there is no real sustained run. Drives the "Never sustained"
  // label instead of showing the horizon-edge date as if it were an FI date.
  scenarioFiSustained = false;

  ngOnChanges() {
    if (!this.calculateInput || !this.forecast) {
      this.scenarioMilestones = null;
      this.baselineMilestones = null;
      return;
    }
    this.recompute();
  }

  formatDate(date: Date | null): string {
    return formatMonthYear(date) || '—';
  }

  deltaLabel(): string {
    if (this.deltaMonths === null || this.deltaMonths === 0) {
      return '';
    }
    const sign = this.deltaMonths < 0 ? '−' : '+';
    return `${sign}${Math.abs(this.deltaMonths)} mo`;
  }

  get deltaClass(): string {
    if (this.deltaMonths === null || this.deltaMonths === 0) {
      return '';
    }
    // A later FI date (positive) is the cost of the compared events; an earlier
    // date (a downsize / windfall) is a win.
    return this.deltaMonths < 0 ? 'text-success' : 'text-danger';
  }

  private recompute() {
    this.baselineMilestones = extractMilestones(this.forecast);

    const compare = this.calculateInput.compareAdjustments || [];
    this.compareNames = compare.map((a) => a.name || 'Untitled adjustment');

    if (compare.length === 0) {
      this.scenarioMilestones = null;
      this.deltaMonths = null;
      this.scenarioFiSustained = false;
      return;
    }

    const scenarioInput = applyEvents(
      this.calculateInput,
      compare.map(adjustmentToEvent)
    );

    // Re-run the time-stepped tax-split projection with the compare-flagged
    // withdrawals STACKED on top of the enabled ones already baked into the
    // baseline. Each drains as of its own date; order is by date inside the
    // allocator. Falls back to the baseline ratios when there's no projection
    // (the static-ratio path, where dated reshaping isn't modeled).
    const projection = this.calculateInput.taxProjection;
    if (projection) {
      const ratios = computeTerminalTaxRatios({
        ...projection,
        reshapes: [...(projection.reshapes ?? []), ...toDatedReshapes(compare)],
        retirements: [
          ...(projection.retirements ?? []),
          ...toRetirements(compare),
        ],
        householdAdjustments: [
          ...(projection.householdAdjustments ?? []),
          ...toHouseholdAdjustments(compare),
        ],
        costAdjustments: [
          ...(projection.costAdjustments ?? []),
          ...toCostAdjustments(compare),
        ],
      });
      if (ratios) {
        scenarioInput.taxFreeRatio = ratios.taxFreeRatio;
        scenarioInput.taxDeferredRatio = ratios.taxDeferredRatio;
        scenarioInput.investmentIncomeRatio = ratios.investmentIncomeRatio;
        scenarioInput.roundAll();
      }
    }

    const scenarioForecast = new Forecast(scenarioInput);
    this.scenarioMilestones = extractMilestones(scenarioForecast);
    this.scenarioFiSustained = isSustained(
      this.scenarioMilestones.fi,
      scenarioForecast
    );
    // A delta is only meaningful against a real FI date; suppress it when the
    // scenario never sustains FI (the label carries the message instead).
    this.deltaMonths = this.scenarioFiSustained
      ? this.diffMonths(this.scenarioMilestones.fi, this.baselineMilestones.fi)
      : null;
  }

  private diffMonths(scenario: Milestone, baseline: Milestone): number | null {
    if (!scenario.date || !baseline.date) {
      return null;
    }
    return monthsBetween(baseline.date, scenario.date);
  }
}
