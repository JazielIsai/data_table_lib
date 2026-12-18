// Spreadsheet-style keys for editable tables. Cells carry data-dt-row / data-dt-col; the
// handler only moves focus or presses the row's own buttons, so it keeps no state.

const CONTROL = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), '
  + 'textarea:not([disabled]), button:not([disabled])';
// These controls already use the arrow keys for themselves.
const OWN_VERTICAL = new Set(['number', 'range', 'date', 'time', 'datetime-local', 'month',
  'week', 'radio']);
const TEXT = new Set(['text', 'search', 'url', 'tel', 'password', 'email']);

const cellOf = (element) => element?.closest?.('td[data-dt-col]');
// A virtualized row being scrolled into view; quick key presses continue from it.
const pendingTargets = new WeakMap();

function keepsArrow(target, key) {
  const tag = target.tagName;
  if (tag === 'SELECT' || tag === 'TEXTAREA') return true;
  if (tag !== 'INPUT') return false;
  const type = (target.getAttribute('type') || 'text').toLowerCase();
  if (OWN_VERTICAL.has(type)) return true;
  if (!TEXT.has(type) || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return false;
  let start;
  let end;
  try {
    start = target.selectionStart;
    end = target.selectionEnd;
  } catch {
    return true;
  }
  // Some input types do not expose the caret; stay in the field rather than guess.
  if (start == null || end == null) return true;
  if (start !== end) return true;
  return key === 'ArrowLeft' ? start > 0 : end < target.value.length;
}

function atTextEdge(target, key) {
  if (target.tagName !== 'INPUT' || !TEXT.has((target.getAttribute('type') || 'text').toLowerCase())) return false;
  try {
    const { selectionStart: start, selectionEnd: end } = target;
    if (start == null || start !== end) return false;
    return key === 'Home' ? start === 0 : end === target.value.length;
  } catch {
    return false;
  }
}

/** Focuses the cell's first control; text fields get the caret at the side you came from. */
function focusIn(cell, caret = 'end') {
  const control = cell?.querySelector(CONTROL);
  if (!control) return false;
  control.focus();
  if (control.tagName === 'INPUT' && TEXT.has(control.type)) {
    const position = caret === 'start' ? 0 : control.value.length;
    try { control.setSelectionRange(position, position); } catch { /* type without a caret */ }
  }
  return true;
}

function cellAt(body, row, col) {
  return body.querySelector(`td[data-dt-row="${row}"][data-dt-col="${col}"]`);
}

/**
 * Handles a keydown inside tbody. `rowCount` is the number of rows on the page and
 * `scrollToRow(index)` brings a virtualized row into the DOM.
 */
export function handleCellKey(event, { rowCount, saveMode, scrollToRow }) {
  if (event.defaultPrevented || event.altKey) return;
  const body = event.currentTarget;
  const target = event.target;
  const cell = cellOf(target);
  if (!cell || !body.contains(cell)) return;
  const row = Number(cell.dataset.dtRow);
  const col = Number(cell.dataset.dtCol);
  const tr = cell.parentElement;

  if (saveMode && event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    const save = tr.querySelector('[data-dt-action="save"]');
    if (save && !save.disabled) {
      event.preventDefault();
      save.click();
    }
    return;
  }
  if (saveMode && event.key === 'Escape' && !event.ctrlKey && !event.metaKey) {
    const cancel = tr.querySelector('[data-dt-action="cancel"]');
    if (cancel && !cancel.disabled) {
      event.preventDefault();
      cancel.click();
      if (document.activeElement === document.body || !body.contains(document.activeElement)) {
        focusIn(cell);
      }
    }
    return;
  }
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  if ((event.key === 'Home' || event.key === 'End') && atTextEdge(target, event.key)) {
    // With the caret already there, the browser would scroll the whole table instead and a
    // virtualized table would unmount the row being edited.
    event.preventDefault();
    return;
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  if (keepsArrow(target, event.key)) return;

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const cells = [...tr.querySelectorAll('td[data-dt-col]')];
    const step = event.key === 'ArrowRight' ? 1 : -1;
    for (let index = cells.indexOf(cell) + step; index >= 0 && index < cells.length; index += step) {
      if (focusIn(cells[index], step === 1 ? 'start' : 'end')) {
        event.preventDefault();
        return;
      }
    }
    return;
  }

  const step = event.key === 'ArrowDown' ? 1 : -1;
  const pending = pendingTargets.get(body);
  const from = pending && pending.col === col && pending.fromRow === row ? pending.row : row;
  for (let next = from + step; next >= 0 && next < rowCount; next += step) {
    const candidate = cellAt(body, next, col);
    if (candidate) {
      if (focusIn(candidate)) {
        pendingTargets.delete(body);
        event.preventDefault();
        return;
      }
      continue;
    }
    // Virtualized: the row is not drawn yet. Scroll to it and focus once it appears.
    if (!scrollToRow) return;
    event.preventDefault();
    const target = { row: next, col, fromRow: row };
    pendingTargets.set(body, target);
    scrollToRow(next);
    // Focus the row as soon as it is drawn, however slow the machine is. Stop if another key
    // took over, or if focus left the table (someone clicked elsewhere).
    let observer;
    const stop = () => {
      observer?.disconnect();
      clearTimeout(safety);
      if (pendingTargets.get(body) === target) pendingTargets.delete(body);
    };
    const tryFocus = () => {
      if (pendingTargets.get(body) !== target) return stop();
      // The row being left may be unmounted while scrolling, which drops focus to the page.
      const active = document.activeElement;
      if (active && active !== document.body && !body.contains(active)) return stop();
      const appeared = cellAt(body, next, col);
      if (!appeared) return undefined;
      stop();
      focusIn(appeared);
      return undefined;
    };
    const safety = setTimeout(stop, 10000);
    if (typeof window.MutationObserver === 'function') {
      observer = new window.MutationObserver(tryFocus);
      observer.observe(body, { childList: true, subtree: true });
    }
    window.requestAnimationFrame(tryFocus);
    return;
  }
}
