const optionLabel = (value, column) => {
  const option = (column.options ?? []).find((item) => String(item.value) === String(value));
  return option ? String(option.label ?? option.value) : String(value);
};

/** A cell as people read it: option labels, yes/no, numbers and dates in the table's language. */
export function printText(value, column, words, locale = 'es') {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? words.importYes : words.importNo;
  if (Array.isArray(value)) return value.map((item) => printText(item, column, words, locale)).join(', ');
  if (column.options?.length) return optionLabel(value, column);
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toLocaleString(locale,
      column.type === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof value === 'number') return value.toLocaleString(locale);
  if (typeof value === 'object') return String(value.alt ?? value.label ?? value.src ?? '');
  const text = String(value);
  const date = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(text);
  if (date && (column.type === 'date' || column.type === 'datetime-local')) {
    const [, year, month, day, hours, minutes] = date;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day), Number(hours ?? 0), Number(minutes ?? 0));
    return parsed.toLocaleString(locale, hours ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
  }
  return text;
}
