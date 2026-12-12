/**
 * Unsaved work guard. A form registers a check that says whether it has
 * changes not saved yet. Leaving the page (menu, browser Back, reload or
 * closing the tab) then asks before those changes are lost.
 */
const checks = new Set<() => boolean>();

export const LEAVE_UNSAVED_MESSAGE = 'You have unsaved changes. Leave and lose them?';

export function registerUnsavedCheck(check: () => boolean): () => void {
  checks.add(check);
  return () => { checks.delete(check); };
}

export function hasUnsavedWork(): boolean {
  for (const check of checks) {
    try { if (check()) return true; } catch { /* a broken check never blocks */ }
  }
  return false;
}

/** True when it is fine to leave: nothing unsaved, or the user agreed. */
export function confirmLeaveUnsaved(): boolean {
  return !hasUnsavedWork() || window.confirm(LEAVE_UNSAVED_MESSAGE);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (event) => {
    if (!hasUnsavedWork()) return;
    event.preventDefault();
    event.returnValue = '';
  });
}
