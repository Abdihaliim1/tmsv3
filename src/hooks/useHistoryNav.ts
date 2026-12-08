import { useEffect, useRef } from 'react';

/**
 * Lets the browser Back and Forward buttons (and the Mac swipe-back) move
 * between app screens. Each screen change is saved as a browser history step
 * under `key`; going Back restores the earlier value.
 *
 * - `merge: false` (the page level) starts a fresh step, so a sub-screen of the
 *   old page (for example an open report) is not carried to the new page.
 * - `merge: true` (a sub-screen such as a report) keeps the page in the step.
 */
export function useHistoryNav<T extends string>(
  key: string,
  value: T,
  setValue: (next: T) => void,
  fallback: T,
  options: { merge?: boolean; canLeave?: () => boolean } = {}
): void {
  const current = useRef(value);
  current.current = value;
  const fromPop = useRef(false);
  const first = useRef(true);
  const setRef = useRef(setValue);
  setRef.current = setValue;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const state = (event.state || {}) as Record<string, unknown>;
      const next = (typeof state[key] === 'string' ? state[key] : fallback) as T;
      if (next === current.current) return;
      if (optionsRef.current.canLeave && !optionsRef.current.canLeave()) {
        // Stay: put back the step the user tried to leave.
        window.history.pushState({ [key]: current.current }, '');
        return;
      }
      fromPop.current = true;
      setRef.current(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [key, fallback]);

  useEffect(() => {
    const state = (window.history.state || {}) as Record<string, unknown>;
    const base = options.merge ? state : {};
    if (first.current) {
      first.current = false;
      if (state[key] !== value) window.history.replaceState({ ...state, [key]: value }, '');
      return;
    }
    if (fromPop.current) { fromPop.current = false; return; }
    if (state[key] === value) return;
    window.history.pushState({ ...base, [key]: value }, '');
  }, [key, value, options.merge]);
}

/** The value saved for `key` in the current browser history step, if any. */
export function historyValue<T extends string>(key: string, fallback: T): T {
  const state = (typeof window !== 'undefined' ? window.history.state : null) as Record<string, unknown> | null;
  return (state && typeof state[key] === 'string' ? state[key] : fallback) as T;
}
