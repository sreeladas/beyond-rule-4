import { ForecastPlaceholder } from './components/ForecastPlaceholder';
import { Header } from './components/Header';
import { BudgetPicker } from './features/budget/BudgetPicker';
import { NetWorthChart } from './features/chart/NetWorthChart';
import { ExpenseImpact } from './features/impact/ExpenseImpact';
import { Levers } from './features/levers/Levers';
import { PlanChanges } from './features/plan-changes/PlanChanges';
import { CoreNumbers } from './features/summary/CoreNumbers';
import { SetupChecklist } from './features/tour/SetupChecklist';

const ROW = 'grid gap-x-8 lg:grid-cols-12 lg:items-start';
const LEFT = 'min-w-0 lg:col-span-5 xl:col-span-4';
const RIGHT = 'min-w-0 lg:col-span-7 xl:col-span-8';

export const App = () => (
  <>
    <Header />
    <main className="mx-auto max-w-screen-2xl px-6 pb-6">
      <SetupChecklist />
      <div className={ROW}>
        <div className={LEFT}>
          <BudgetPicker />
        </div>
        <div className={RIGHT}>
          <ForecastPlaceholder className="mt-8 h-64 xl:h-44" />
          <CoreNumbers />
        </div>
      </div>
      <div className={ROW}>
        <div className={`${RIGHT} lg:sticky lg:top-0 lg:order-last`}>
          <ForecastPlaceholder className="mt-8 h-112" />
          <NetWorthChart />
          <div className="lg:hidden">
            <ForecastPlaceholder className="mt-4 h-80" />
            <Levers />
          </div>
          <ForecastPlaceholder className="mt-8 h-14" />
          <ExpenseImpact />
        </div>
        <div className={LEFT}>
          <div className="hidden lg:block">
            <ForecastPlaceholder className="mt-8 h-66" />
            <Levers />
          </div>
          <PlanChanges />
        </div>
      </div>
    </main>
  </>
);
