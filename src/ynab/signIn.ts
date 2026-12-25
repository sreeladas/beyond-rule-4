import { forgetBudget } from './rememberedBudget';

const TOKEN_KEY = 'ynab_access_token';
const STATE_KEY = 'ynab_sign_in_state';

export function startSignIn(clientId: string, appUrl: string) {
  const state = crypto.randomUUID();
  window.sessionStorage.setItem(STATE_KEY, state);

  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/connect`,
    response_type: 'token',
    scope: 'read-only',
    state,
  });
  window.location.assign(`https://app.ynab.com/oauth/authorize?${query}`);
}

export function finishSignIn() {
  const { hash, pathname } = window.location;
  const response = new URLSearchParams(hash.slice(1));
  const token = response.get('access_token');
  if (!token && pathname !== '/connect') return;
  window.history.replaceState(null, '', '/');

  const expectedState = window.sessionStorage.getItem(STATE_KEY);
  window.sessionStorage.removeItem(STATE_KEY);
  if (token && expectedState && response.get('state') === expectedState) {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export const savedToken = () =>
  window.sessionStorage.getItem(TOKEN_KEY) ?? undefined;

export const signOut = () => {
  window.sessionStorage.removeItem(TOKEN_KEY);
  forgetBudget();
};
