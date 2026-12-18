import { checkSchema } from './schema.js';
import { importableColumns } from './importColumns.js';

/** Lowercase, without accents, spaces or punctuation: «Categoría» matches «categoria». */
const normalize = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * For each file header, the field it fills, or '' to skip it. Headers match a column's
 * headerName or field; each column is used once, by the first header that matches it.
 */
export function matchColumns(headers, columns) {
  const candidates = importableColumns(columns);
  const used = new Set();
  return headers.map((header) => {
    const key = normalize(header);
    if (!key) return '';
    const column = candidates.find((item) => !used.has(String(item.field))
      && (normalize(item.headerName) === key || normalize(item.field) === key));
    if (!column) return '';
    used.add(String(column.field));
    return String(column.field);
  });
}

const pad = (number) => String(number).padStart(2, '0');
const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const isoTime = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** 2026-12-18, 18/12/2026 or 18-12-2026, with an optional time. */
function readDate(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value).trim();
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  let parts;
  if (match) parts = [match[1], match[2], match[3], match[4], match[5], match[6]];
  else {
    match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
    if (match) parts = [match[3], match[2], match[1], match[4], match[5], match[6]];
  }
  if (!parts) return null;
  const [year, month, day, hours = 0, minutes = 0, seconds = 0] = parts.map((part) => Number(part ?? 0));
  const date = new Date(year, month - 1, day, hours, minutes, seconds);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function readNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  let text = String(value).trim().replace(/\s/g, '');
  // 1.234,5 and 12,5 use a decimal comma; 1,234.5 a decimal point.
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(text) || /^-?\d+,\d+$/.test(text)) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else text = text.replace(/,/g, '');
  const number = Number(text);
  return text !== '' && Number.isFinite(number) ? number : null;
}

// Yes and no in Spanish, English, Portuguese and French, without accents.
const TRUE = new Set(['true', 'si', 'yes', 'y', 's', '1', 'x', 'verdadero', 'activo', 'on',
  'sim', 'verdadeiro', 'ativo', 'oui', 'o', 'vrai', 'actif']);
const FALSE = new Set(['false', 'no', 'n', '0', 'falso', 'inactivo', 'off',
  'nao', 'inativo', 'non', 'faux', 'inactif']);

function readOption(value, column) {
  const options = column.options ?? [];
  const text = String(value).trim();
  const found = options.find((option) => String(option.value) === text)
    ?? options.find((option) => normalize(option.label) === normalize(text))
    ?? options.find((option) => normalize(option.value) === normalize(text));
  return found ? { value: found.value } : null;
}

/** One file value as the column expects it, or { error }. Empty values become undefined. */
export function convertValue(value, column, words) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return { value: column.type === 'checkbox' || column.type === 'switch' ? false : undefined };
  }
  switch (column.type) {
    case 'number':
    case 'range': {
      const number = readNumber(value);
      return number === null ? { error: words.importInvalidNumber } : { value: number };
    }
    case 'checkbox':
    case 'switch': {
      if (typeof value === 'boolean') return { value };
      const key = normalize(value);
      if (TRUE.has(key)) return { value: true };
      if (FALSE.has(key)) return { value: false };
      return { error: words.importInvalidBoolean };
    }
    case 'date':
    case 'datetime-local': {
      const date = readDate(value);
      if (!date) return { error: words.importInvalidDate };
      return { value: column.type === 'date' ? isoDate(date) : `${isoDate(date)}T${isoTime(date)}` };
    }
    case 'time': {
      if (value instanceof Date) return { value: isoTime(value) };
      const match = /^(\d{1,2}):(\d{2})/.exec(String(value).trim());
      return match ? { value: `${pad(match[1])}:${match[2]}` } : { error: words.importInvalidDate };
    }
    case 'select':
    case 'radio': {
      const found = readOption(value, column);
      return found ?? { error: words.importInvalidOption };
    }
    case 'checkbox-group': {
      const parts = String(value).split(/[,;]/).map((part) => part.trim()).filter(Boolean);
      const found = parts.map((part) => readOption(part, column));
      return found.every(Boolean) ? { value: found.map((item) => item.value) }
        : { error: words.importInvalidOption };
    }
    default:
      return { value: value instanceof Date ? isoDate(value) : String(value) };
  }
}

/**
 * Turns file rows into table rows. `mapping[i]` is the field for column i of the file, or ''.
 * Returns one entry per data row: { line, row, errors } where errors maps a field (or '') to a message.
 */
export async function prepareRows({ records, mapping, columns, schema, words }) {
  const byField = new Map(columns.map((column) => [String(column.field), column]));
  const fields = new Set(mapping.filter(Boolean));
  return Promise.all(records.map(async (record, index) => {
    const row = {};
    const errors = {};
    mapping.forEach((field, column) => {
      if (!field) return;
      const converted = convertValue(record[column], byField.get(field), words);
      if (converted.error) errors[field] = converted.error;
      else if (converted.value !== undefined) row[field] = converted.value;
    });
    for (const field of fields) {
      const column = byField.get(field);
      if (!errors[field] && column?.validate) {
        const message = column.validate(row[field], row);
        if (message) errors[field] = message;
      }
    }
    let result = row;
    if (schema && !Object.keys(errors).length) {
      const checked = await checkSchema(schema, row, new Set(byField.keys()));
      Object.assign(errors, checked.fields);
      if (checked.row.length) errors[''] = checked.row.join(' · ');
      if (checked.value) result = { ...row, ...checked.value };
    }
    // Line numbers as a spreadsheet shows them: the header is line 1.
    return { line: index + 2, row: result, errors };
  }));
}
