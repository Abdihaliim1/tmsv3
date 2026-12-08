import { useEffect, useRef, RefObject } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Keyboard use for a dialog: focus moves inside on open, Tab and Shift+Tab
 * stay inside, Escape closes (same as Cancel), and focus returns on close.
 */
export function useModalKeyboard(isOpen: boolean, onClose: () => void, panelRef: RefObject<HTMLElement>): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const items = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) || []);
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const first = items().find(el => el.tagName !== 'BUTTON') || items()[0];
      first?.focus();
    }
    const onKey = (e: KeyboardEvent) => {
      const root = panelRef.current;
      if (!root) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = items();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !root.contains(active)) { e.preventDefault(); first.focus(); return; }
      if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) previous.focus();
    };
  }, [isOpen, panelRef]);
}
