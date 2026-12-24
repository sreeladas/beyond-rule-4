const TOKEN_COOKIE = 'ynab_access_token';
const TOKEN_LIFETIME_SECONDS = 2 * 60 * 60;

const writeTokenCookie = (token: string, maxAge: number) => {
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; max-age=${maxAge}; path=/; SameSite=Strict`;
};

export function signInUrl(clientId: string, appUrl: string): string {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/connect`,
    response_type: 'token',
    scope: 'read-only',
  });
  return `https://app.ynab.com/oauth/authorize?${query}`;
}

export function moveTokenFromAddressToCookie() {
  const { hash, pathname, search } = window.location;
  const token = new URLSearchParams(hash.slice(1)).get('access_token');
  if (!token) return;
  writeTokenCookie(token, TOKEN_LIFETIME_SECONDS);
  window.history.replaceState(null, '', pathname + search);
}

export function savedToken(): string | undefined {
  const cookie = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${TOKEN_COOKIE}=`));
  return cookie && decodeURIComponent(cookie.slice(TOKEN_COOKIE.length + 1));
}

export const signOut = () => writeTokenCookie('', 0);
