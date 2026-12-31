import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Focuses the main region (fallback when there is no better target). */
export function focusMain() {
  document.getElementById('main')?.focus();
}

/**
 * Modal dialog behavior: moves focus into the dialog, traps Tab inside it,
 * closes on Escape and returns focus to the element that opened it.
 */
export function useDialog(ref: RefObject<HTMLElement>, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = ref.current;
    if (!node) return;
    // A radio group with a choice is one tab stop, the chosen radio: the others are not reachable with Tab.
    const items = () => {
      const all = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      const chosen = new Set(all.filter((el) => el instanceof HTMLInputElement && el.type === 'radio' && el.checked).map((el) => (el as HTMLInputElement).name));
      return all.filter((el) => !(el instanceof HTMLInputElement && el.type === 'radio' && !el.checked && chosen.has(el.name)));
    };
    (items()[0] ?? node).focus();

    function onKey(e: KeyboardEvent) {
      // Hidden while the next screen downloads (React keeps the old one, with its dialog): let the keys be.
      if (!node!.getClientRects().length) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = items();
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      // Backwards from anything that is not a tab stop (a focused heading) would leave the dialog too.
      if (e.shiftKey && (active === first || !list.includes(active as HTMLElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !node!.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Focus already placed elsewhere (the next screen's heading) is left there.
      const now = document.activeElement;
      if (now && now !== document.body && now.id !== 'main' && !node.contains(now)) return;
      if (opener && opener.isConnected && opener !== document.body) opener.focus();
      else focusMain();
    };
  }, [ref]);
}
