import logo from '../../assets/favicon-96x96.png';
import { startSignIn } from '../../ynab/signIn';
import { ProfileDialog } from '../features/profile/ProfileDialog';
import { SettingsDialog } from '../features/settings/SettingsDialog';
import { usePlan } from '../state/usePlan';
import { ThemeSwitch } from './ThemeSwitch';
import { Button } from './ui/button';

const authorize = () =>
  startSignIn(import.meta.env.CLIENT_ID, import.meta.env.APP_URL);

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
      <div className="flex flex-wrap gap-2">
        <ProfileDialog />
        <SettingsDialog />
        {token ? (
          <Button
            variant="outline"
            onClick={() => dispatch({ type: 'sign-out', expired: false })}
          >
            Log out
          </Button>
        ) : (
          <Button onClick={authorize}>Authorize with YNAB</Button>
        )}
        <ThemeSwitch />
      </div>
    </header>
  );
};
