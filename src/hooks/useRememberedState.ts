import { useEffect, useState } from 'react';

/**
 * useState that remembers its value for this browser tab (sessionStorage), so
 * a page's filters are still set when you come back to the page. Closing the
 * tab forgets them.
 */
export function useRememberedState<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void] {
  const storageKey = `tms-filter:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.sessionStorage.getItem(storageKey) : null;
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  }, [storageKey, value]);
  return [value, setValue];
}
