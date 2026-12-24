import { Component, OnInit, Input, OnChanges, SimpleChanges, } from '@angular/core';
import { Forecast } from '../../models/forecast.model';
import { CalculateInput } from '../../models/calculate-input.model';
import { ExtraSpendingImpact, extraSpendingImpacts, lastSustained } from '../milestone-utility';
import { monthsBetween } from '../../utilities/date-utility';

@Component({
    selector: 'app-expense-impact',
    templateUrl: 'impact.component.html',
    standalone: false
})

export class ImpactComponent implements OnInit, OnChanges {

    @Input() calculateInput: CalculateInput;
    @Input() forecast: Forecast;

    spendingCategoriesWithImpact;
    extraSpending: ExtraSpendingImpact[] = [];

    ngOnInit() {
        this.calculateData();
    }

    ngOnChanges(changes: SimpleChanges): void {
        this.calculateData();
    }

    calculateData() {
        this.extraSpending = extraSpendingImpacts(this.calculateInput, this.forecast);

        if (!this.calculateInput.budgetCategoryGroups) {
            return;
        }

        const currentFiForecast = this.getFiForecast(this.forecast, this.calculateInput.fiNumber);

        if (!currentFiForecast) {
            return;
        }

        const categories = [].concat(...this.calculateInput.budgetCategoryGroups.map((group) => {
            return group.categories;
        }));
        const categoriesWithSpending = categories.filter((category) => {
            return category.fiBudget > 0;
        }).sort((a, b) => {
            return b.fiBudget - a.fiBudget;
        });

        this.spendingCategoriesWithImpact = categoriesWithSpending.map((category) => {
            const isFi = currentFiForecast.date < new Date();

            let impactDate = 'Achieved FI!';
            if (isFi) {

                return {
                    category,
                    impactDate,
                    isFi
                };
            }

            const modifiedCalcInput = this.getModifiedCalculateInput(category.fiBudget);
            const modifiedForecast = new Forecast(modifiedCalcInput);
            const modifiedFiForecast = this.getFiForecast(modifiedForecast, modifiedCalcInput.fiNumber);

            impactDate = modifiedFiForecast
                ? this.getImpactDateText(currentFiForecast.date, modifiedFiForecast.date)
                : '—';

            return {
                category,
                impactDate,
                isFi
            };
        });
    }

    delayText(row: ExtraSpendingImpact): string {
        if (row.delayMonths === null) {
            return 'Never sustained';
        }
        if (row.fiDate <= new Date()) {
            return 'Still FI';
        }
        const months = row.delayMonths % 12;
        const years = (row.delayMonths - months) / 12;
        return this.getTimeString(years, 'year') + this.getTimeString(months, 'month') || '<1 month';
    }

    private getModifiedCalculateInput(fiSpendingReductionPerMonth: number): CalculateInput {
        // Start from a full copy so the counterfactual matches the baseline on
        // everything except the expense being cut: SWR, growth, net worth, lean
        // expenses, contribution adjustments, etc. all carry over.
        const calcInput = new CalculateInput(this.calculateInput);
        calcInput.annualExpenses = this.calculateInput.annualExpenses - fiSpendingReductionPerMonth * 12;
        calcInput.monthlyContribution = this.calculateInput.monthlyContribution + fiSpendingReductionPerMonth;
        // Keep the baseline tax mix so the impact reflects ONLY the cut expense.
        // (Flipping the whole portfolio to taxable shifts the FIRE number by a
        // large amount common to every category, swamping the expense itself.)
        calcInput.roundAll();
        return calcInput;
    }

    private getFiForecast(forecast: Forecast, fiNumber: number) {
        return lastSustained(forecast, f => f.netWorth >= fiNumber);
    }

    private getImpactDateText(currentDate: Date, newDate: Date): string {
        let monthDifference = monthsBetween(newDate, currentDate);

        if (monthDifference === 0) {
            return '<1 month';
        }

        monthDifference = Math.abs(monthDifference);

        const months = monthDifference % 12;
        const years = (monthDifference - months) / 12;
        const difference = this.getTimeString(years, 'year') + this.getTimeString(months, 'month');
        return difference;
    }

    private getTimeString(timeDifference: number, unit: string): string {
        if (timeDifference === 0) {
            return '';
        }
        if (timeDifference === 1) {
            return `1 ${unit} `;
        }
        return `${timeDifference} ${unit}s `;
    }
}
