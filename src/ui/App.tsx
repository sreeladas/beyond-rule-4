import { Header } from './components/Header';
import { BudgetPicker } from './features/budget/BudgetPicker';
import { FiDates } from './features/summary/FiDates';

export const App = () => (
  <>
    <Header />
    <main className="mx-auto max-w-5xl px-6 pb-6">
      <BudgetPicker />
      <FiDates />
    </main>
  </>
);
