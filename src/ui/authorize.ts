import { startSignIn } from '../ynab/signIn';

export const authorize = () =>
  startSignIn(import.meta.env.CLIENT_ID, import.meta.env.APP_URL);
