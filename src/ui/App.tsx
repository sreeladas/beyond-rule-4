import { Header } from './components/Header';
import { BudgetPicker } from './features/budget/BudgetPicker';
import { LazyNetWorthChart } from './features/chart/LazyNetWorthChart';
import { ExpenseImpact } from './features/impact/ExpenseImpact';
import { Levers } from './features/levers/Levers';
import { PlanChanges } from './features/plan-changes/PlanChanges';
import { CoreNumbers } from './features/summary/CoreNumbers';
import { SetupChecklist } from './features/tour/SetupChecklist';
import { useMediaQuery } from './lib/mediaQuery';

const ROW = 'grid gap-x-8 lg:grid-cols-12 lg:items-start';
const LEFT = 'min-w-0 lg:col-span-5 xl:col-span-4';
const RIGHT = 'min-w-0 lg:col-span-7 xl:col-span-8';
const TWO_COLUMNS = '(width >= 64rem)';

export const App = () => {
  const hasTwoColumns = useMediaQuery(TWO_COLUMNS);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-screen-2xl px-6 pb-6">
        <SetupChecklist />
        <div className={ROW}>
          <div className={LEFT}>
            <BudgetPicker />
          </div>
          <div className={RIGHT}>
            <CoreNumbers />
          </div>
        </div>
        <div className={ROW}>
          <div className={`${RIGHT} lg:order-last`}>
            <LazyNetWorthChart />
            {!hasTwoColumns && <Levers />}
            <ExpenseImpact />
          </div>
          <div className={LEFT}>
            {hasTwoColumns && <Levers />}
            <PlanChanges />
          </div>
        </div>
      </main>
    </>
  );
};
