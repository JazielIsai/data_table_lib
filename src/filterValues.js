const KINDS = new Set(['range', 'dateRange', 'options']);
const DAY = /^\d{4}-\d{2}-\d{2}/;
const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const hasBound = (bound) => bound !== undefined && bound !== null && bound !== '';

/** The filter a column offers: 'text', 'range', 'dateRange', 'options', or null for none. */
export function filterKind(column) {
  if (!column || (!column.filterable && !column.filter)) return null;
  return KINDS.has(column.filter) ? column.filter : 'text';
}

/** True when a filter value would not filter anything. */
export function isEmptyFilter(value) {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  if (isPlainObject(value)) return !hasBound(value.min) && !hasBound(value.max);
  return false;
}

/** A range whose bounds are numbers, as typed into a number range filter. */
export function isNumericRange(value) {
  return isPlainObject(value) && (typeof value.min === 'number' || typeof value.max === 'number');
}

const pad = (number) => String(number).padStart(2, '0');

/** The day of a cell as 'YYYY-MM-DD': local date of a Date, or the start of an ISO text. */
export function cellDay(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null
      : `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return typeof value === 'string' && DAY.test(value) ? value.slice(0, 10) : null;
}

const toNumber = (value) => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return NaN;
  return Number(value);
};

function inRange(value, { min, max }) {
  if (hasBound(min) && value < min) return false;
  if (hasBound(max) && value > max) return false;
  return true;
}

const display = (value) => value == null ? '' : String(value);

/** Whether a cell passes a non-empty typed filter. Text filters are handled by filterRows. */
export function matchesFilter(cellValue, filter, column, row) {
  if (column?.filterFn) return column.filterFn(cellValue, filter, row);
  const kind = filterKind(column);
  if (kind === 'range' && isPlainObject(filter)) {
    const number = toNumber(cellValue);
    if (!Number.isFinite(number)) return false;
    return inRange(number, { min: hasBound(filter.min) ? Number(filter.min) : undefined,
      max: hasBound(filter.max) ? Number(filter.max) : undefined });
  }
  if (kind === 'dateRange' && isPlainObject(filter)) {
    const day = cellDay(cellValue);
    return day !== null && inRange(day, filter);
  }
  if (kind === 'options' && Array.isArray(filter)) {
    const wanted = new Set(filter.map(display));
    const values = Array.isArray(cellValue) ? cellValue : [cellValue];
    return values.some((value) => value != null && wanted.has(display(value)));
  }
  return display(cellValue).toLocaleLowerCase().includes(display(filter).toLocaleLowerCase());
}

const isPrimitive = (value) => ['string', 'number', 'boolean'].includes(typeof value);
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const validBounds = (value, check) => isPlainObject(value)
  && ['min', 'max'].every((key) => value[key] === undefined || check(value[key]));

/** Whether a stored filter value has the shape the column's filter expects. */
export function isValidFilterValue(kind, value) {
  if (kind === 'range') return validBounds(value, (bound) => typeof bound === 'number' && Number.isFinite(bound));
  if (kind === 'dateRange') return validBounds(value, (bound) => typeof bound === 'string' && DAY_ONLY.test(bound));
  if (kind === 'options') return Array.isArray(value) && value.every(isPrimitive);
  return typeof value === 'string';
}

/** A filter value worth keeping in a view: text, a list of plain values or a range object. */
export function isStorableFilter(value) {
  if (isEmptyFilter(value)) return false;
  if (typeof value === 'string') return true;
  if (Array.isArray(value)) return value.every(isPrimitive);
  return isPlainObject(value);
}

/**
 * The choices of an 'options' filter: the column's options, Yes / No for checkbox and switch
 * columns, or else each distinct value of the rows (and of extraValues) once, sorted.
 */
export function filterOptions(column, rows, words, locale, extraValues = []) {
  if (Array.isArray(column.options) && column.options.length) return column.options;
  if (column.type === 'checkbox' || column.type === 'switch') {
    return [{ value: true, label: words.yes }, { value: false, label: words.no }];
  }
  const seen = new Map();
  for (const value of extraValues) if (isPrimitive(value) && value !== '') seen.set(String(value), value);
  for (const row of rows ?? []) {
    const cell = row?.[column.field];
    for (const value of Array.isArray(cell) ? cell : [cell]) {
      if (value === null || value === undefined || value === '' || !isPrimitive(value)) continue;
      if (!seen.has(String(value))) seen.set(String(value), value);
    }
  }
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return [...seen.values()].sort((a, b) => collator.compare(String(a), String(b)))
    .map((value) => ({ value, label: String(value) }));
}

/**
 * What changes while someone types: the search and every number range. Remote tables wait a
 * moment after it changes before they ask the server; other changes ask right away.
 */
export function typingKey(search, filters) {
  const ranges = Object.entries(filters ?? {}).filter(([, value]) => isNumericRange(value))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([search ?? '', ranges]);
}
