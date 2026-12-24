import { Header } from './components/Header';
import { BudgetPicker } from './features/budget/BudgetPicker';
import { NetWorthChart } from './features/chart/NetWorthChart';
import { ExpenseImpact } from './features/impact/ExpenseImpact';
import { PlanChanges } from './features/plan-changes/PlanChanges';
import { CoreNumbers } from './features/summary/CoreNumbers';

export const App = () => (
  <>
    <Header />
    <main className="mx-auto max-w-screen-2xl px-6 pb-6">
      <BudgetPicker />
      <div className="grid gap-x-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:sticky lg:top-0 lg:order-last lg:col-span-7 xl:col-span-8">
          <CoreNumbers />
          <NetWorthChart />
          <ExpenseImpact />
        </div>
        <div className="lg:col-span-5 xl:col-span-4">
          <PlanChanges />
        </div>
      </div>
    </main>
  </>
);
