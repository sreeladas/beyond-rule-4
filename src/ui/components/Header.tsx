import { LogOutIcon } from 'lucide-react';
import logo from '../../assets/favicon-96x96.png';
import { authorize } from '../authorize';
import { ProfileDialog } from '../features/profile/ProfileDialog';
import { SettingsDialog } from '../features/settings/SettingsDialog';
import { usePlan } from '../state/usePlan';
import { HeaderButton } from './HeaderButton';
import { ThemeSwitch } from './ThemeSwitch';
import { Button } from './ui/button';

export const Header = () => {
  const { token, dispatch } = usePlan();

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2">
      <h1 className="flex items-center gap-2 text-xl">
        <img src={logo} alt="" className="size-10" />
        <span>
          <b className="italic">fast</b>FIRE<b className="italic">ward</b>
        </span>
      </h1>
      <div className="flex flex-wrap gap-1 sm:gap-2">
        <ProfileDialog />
        <SettingsDialog />
        {token ? (
          <HeaderButton
            icon={LogOutIcon}
            label="Log out"
            onClick={() => dispatch({ type: 'sign-out', expired: false })}
          />
        ) : (
          <Button onClick={authorize}>
            <span>
              Authorize <span className="max-sm:hidden">with YNAB</span>
            </span>
          </Button>
        )}
        <ThemeSwitch />
      </div>
    </header>
  );
};
