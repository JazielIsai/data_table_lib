import { useEffect, useRef, useState } from 'react';
import { isEmptyFilter } from './filterValues.js';

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Drops empty bounds; an empty range becomes undefined so the table forgets it. */
function withBound(range, key, bound) {
  const next = { ...(isPlainObject(range) ? range : {}) };
  if (bound === undefined) delete next[key];
  else next[key] = bound;
  return isEmptyFilter(next) ? undefined : next;
}

/** A number field that keeps what is typed ("1.", "-") while the filter holds numbers. */
function NumberBound({ value, onChange, label, placeholder, disabled }) {
  const [text, setText] = useState(value ?? '');
  useEffect(() => {
    setText((current) => (current !== '' && Number(current) === value) ? current : (value ?? ''));
  }, [value]);
  return <input className="dt-control" type="number" inputMode="decimal" aria-label={label}
    placeholder={placeholder} value={text} disabled={disabled}
    onChange={(event) => {
      const next = event.target.value;
      setText(next);
      const number = next.trim() === '' ? undefined : Number(next);
      if (number === undefined || Number.isFinite(number)) onChange(number);
    }} />;
}

function OptionsFilter({ value, options, onChange, label, header, disabled, words }) {
  const details = useRef(null);
  const chosen = Array.isArray(value) ? value : [];
  const chosenKeys = new Set(chosen.map(String));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => { if (details.current) details.current.open = false; setOpen(false); };
    // The clear button sits beside the list, so the whole filter counts as inside.
    const inside = (node) => Boolean(node && details.current?.parentElement?.contains(node));
    const onKey = (event) => {
      if (event.key !== 'Escape' || !inside(document.activeElement)) return;
      event.stopPropagation();
      close();
      details.current?.querySelector('summary')?.focus();
    };
    // Closing on press would move the clear button from under the pointer.
    const onOutside = (event) => { if (!inside(event.target)) close(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('focusin', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('focusin', onOutside);
    };
  }, [open]);

  const only = chosen.length === 1
    ? options.find((option) => String(option.value) === String(chosen[0])) : undefined;
  const summary = chosen.length === 0 ? words.filterAll
    : chosen.length === 1 ? (only?.label ?? String(chosen[0])) : words.filterSelected(chosen.length);
  // A JSX label shows as is, but the accessible name needs text.
  const summaryText = ['string', 'number'].includes(typeof summary) ? summary : String(chosen[0]);
  const toggle = (option) => {
    const key = String(option.value);
    const next = chosenKeys.has(key)
      ? chosen.filter((item) => String(item) !== key) : [...chosen, option.value];
    onChange(next.length ? next : undefined);
  };

  return <details className="dt-filter-options" ref={details}
    onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="dt-control" aria-label={`${label}: ${summaryText}`}
      onClick={(event) => {
        // JSDOM and some engines do not toggle <details> on their own.
        event.preventDefault();
        const element = details.current;
        if (element) { element.open = !element.open; setOpen(element.open); }
      }}>{summary}</summary>
    <fieldset className="dt-filter-options-list" disabled={disabled}>
      <legend className="dt-visually-hidden">{header}</legend>
      {options.map((option) => <label key={String(option.value)}>
        <input type="checkbox" checked={chosenKeys.has(String(option.value))}
          onChange={() => toggle(option)} />
        {option.label}
      </label>)}
    </fieldset>
  </details>;
}

/** The control for a typed filter: 'range', 'dateRange' or 'options'. */
export function FilterControl({ kind, header, value, onChange, options = [], disabled = false, words }) {
  const label = words.filter(header);
  let control = null;
  if (kind === 'range') {
    control = <div className="dt-filter-range">
      {['min', 'max'].map((key) => <NumberBound key={key} disabled={disabled}
        value={isPlainObject(value) && typeof value[key] === 'number' ? value[key] : undefined}
        label={`${label}: ${key === 'min' ? words.filterMin : words.filterMax}`}
        placeholder={key === 'min' ? words.filterMin : words.filterMax}
        onChange={(bound) => onChange(withBound(value, key, bound))} />)}
    </div>;
  } else if (kind === 'dateRange') {
    control = <div className="dt-filter-range">
      {['min', 'max'].map((key) => <input key={key} className="dt-control" type="date"
        disabled={disabled}
        aria-label={`${label}: ${key === 'min' ? words.filterFrom : words.filterTo}`}
        title={key === 'min' ? words.filterFrom : words.filterTo}
        value={isPlainObject(value) && typeof value[key] === 'string' ? value[key] : ''}
        onChange={(event) => onChange(withBound(value, key, event.target.value || undefined))} />)}
    </div>;
  } else if (kind === 'options') {
    control = <OptionsFilter value={value} options={options} onChange={onChange} label={label}
      header={header} disabled={disabled} words={words} />;
  }
  return <div className="dt-filter">
    {control}
    {!isEmptyFilter(value) && !disabled && <button type="button" className="dt-filter-clear"
      aria-label={words.clearFilter(header)} onClick={() => onChange(undefined)}>×</button>}
  </div>;
}
