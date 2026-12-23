// Column totals: what the footer, Excel and print show below the rows.

const isEmpty = (value) => value == null || (typeof value === 'string' && value.trim() === '');
/** A finite number, or a numeric string such as "12.5"; anything else is null. */
const numberOf = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || isEmpty(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

/** One column's total. Returns null when there is nothing to add up. */
export function aggregate(kind, rows, field) {
  const values = rows.map((row) => row?.[field]);
  if (typeof kind === 'function') return kind(values, rows);
  if (kind === 'count') return values.filter((value) => !isEmpty(value)).length;
  const numbers = values.map(numberOf).filter((value) => value !== null);
  if (!numbers.length) return null;
  if (kind === 'sum') return numbers.reduce((sum, value) => sum + value, 0);
  if (kind === 'avg') return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
  // A loop, not Math.min(...numbers): spreading a huge array overflows the stack.
  if (kind === 'min') return numbers.reduce((low, value) => value < low ? value : low, Infinity);
  if (kind === 'max') return numbers.reduce((high, value) => value > high ? value : high, -Infinity);
  return null;
}

/**
 * Totals by field. Server totals win; local ones are added only when the rows are complete.
 */
export function columnTotals(rows, columns, { serverTotals, localAllowed = true } = {}) {
  const totals = {};
  for (const column of columns) {
    if (serverTotals && Object.hasOwn(serverTotals, column.field)) totals[column.field] = serverTotals[column.field];
    else if (column.total && localAllowed) totals[column.field] = aggregate(column.total, rows, column.field);
  }
  return totals;
}

/** How a total reads: the column's formatter, numbers in the table's language, or text. */
export function formatTotal(value, column, locale) {
  if (column?.formatTotal) return column.formatTotal(value);
  if (value == null) return '';
  if (typeof value === 'number') return new Intl.NumberFormat(locale).format(value);
  return String(value);
}

/** Whether any column asks for a total or the server sent one. */
export function hasTotals(columns, serverTotals) {
  return columns.some((column) => column.total || (serverTotals && Object.hasOwn(serverTotals, column.field)));
}
