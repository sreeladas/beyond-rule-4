import { MoonIcon, SunIcon } from 'lucide-react';
import { usePlan } from '../state/usePlan';
import { Button } from './ui/button';

export const ThemeSwitch = () => {
  const { settings, dispatch } = usePlan();
  const otherTheme = settings.theme === 'light' ? 'dark' : 'light';

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={`Switch to ${otherTheme} mode`}
      onClick={() =>
        dispatch({ type: 'change-settings', changes: { theme: otherTheme } })
      }
    >
      {otherTheme === 'light' ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
};
