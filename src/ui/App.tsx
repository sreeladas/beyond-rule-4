import { ThemeSwitch } from './components/ThemeSwitch';
import { FiDates } from './features/summary/FiDates';
import { ProfileDialog } from './features/profile/ProfileDialog';

export const App = () => (
  <main className="mx-auto max-w-5xl p-6">
    <header className="flex items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold">fastFIREward</h1>
      <div className="flex gap-2">
        <ProfileDialog />
        <ThemeSwitch />
      </div>
    </header>
    <FiDates />
  </main>
);
