import { useCallback, useSyncExternalStore } from 'react';

export const PHONE_WIDTH = '(width < 40rem)';

// jsdom has no matchMedia.
export const matchesMedia = (query: string) =>
  window.matchMedia?.(query).matches ?? false;

export const useMediaQuery = (query: string) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchesMedia(query));
};
