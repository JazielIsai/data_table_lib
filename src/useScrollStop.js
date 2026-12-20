import { useEffect, useState } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), '
  + 'textarea:not(:disabled), summary, [tabindex="0"]';

/**
 * Whether a scroll area needs a tab stop of its own: its content does not fit and nothing inside
 * takes the focus, so the keyboard could not reach the hidden part.
 */
export function useScrollStop(ref) {
  const [needed, setNeeded] = useState(false);
  // Rows and columns change what fits and what can be focused, so every render checks again.
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const check = () => setNeeded(element.scrollWidth > element.clientWidth + 1
      && !element.querySelector(FOCUSABLE));
    check();
    if (typeof window.ResizeObserver !== 'function') return undefined;
    const observer = new window.ResizeObserver(check);
    observer.observe(element);
    const table = element.querySelector('table');
    if (table) observer.observe(table);
    return () => observer.disconnect();
  });
  return needed;
}
