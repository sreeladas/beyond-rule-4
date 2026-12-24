import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { finishSignIn, savedToken, signOut, startSignIn } from './signIn';

const APP_URL = 'https://app.example';

let address: URL;

const returnWith = (response: Record<string, string>) => {
  address = new URL(`${APP_URL}/connect#${new URLSearchParams(response)}`);
};

beforeEach(() => {
  const stored = new Map<string, string>();
  address = new URL(APP_URL);
  vi.stubGlobal('window', {
    get location() {
      const { hash, pathname, search } = address;
      const assign = (url: string) => (address = new URL(url));
      return { hash, pathname, search, assign };
    },
    history: {
      replaceState: (_state: null, _title: string, path: string) =>
        (address = new URL(path, APP_URL)),
    },
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signing in to YNAB', () => {
  it('keeps the token from a sign-in this tab started until signing out', () => {
    startSignIn('client', APP_URL);
    const state = address.searchParams.get('state') ?? '';
    returnWith({ access_token: 'mine', state });
    finishSignIn();
    expect(savedToken()).toBe('mine');
    expect(address.href).toBe(`${APP_URL}/connect`);

    signOut();
    expect(savedToken()).toBeUndefined();
  });

  it('ignores a token from a link this tab did not ask for', () => {
    returnWith({ access_token: 'theirs' });
    finishSignIn();
    expect(savedToken()).toBeUndefined();

    startSignIn('client', APP_URL);
    returnWith({ access_token: 'theirs', state: 'guess' });
    finishSignIn();
    expect(savedToken()).toBeUndefined();
    expect(address.hash).toBe('');
  });
});
