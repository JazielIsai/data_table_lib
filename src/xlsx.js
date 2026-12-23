// A small Excel (.xlsx) writer: one sheet, typed cells, bold frozen header and column widths.
// An .xlsx file is a zip of XML parts; this writes them uncompressed ("stored").

const MAX_TEXT = 32767;
const STYLE = { header: 1, date: 2, dateTime: 3 };

const escapeXml = (text) => text
  // Characters XML 1.0 cannot hold.
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const columnName = (index) => {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
};

/** Days since 1899-12-30, Excel's date origin, keeping the clock time the viewer sees. */
const excelDate = (date) => (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(),
  date.getHours(), date.getMinutes(), date.getSeconds()) / 86400000) + 25569;

const DATE_TEXT = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

function asText(value) {
  if (Array.isArray(value)) return value.map(asText).join(', ');
  if (typeof value === 'object') return value.alt ?? value.src ?? JSON.stringify(value);
  return String(value);
}

/** What a cell becomes: a number, a boolean, a date or text. */
export function xlsxCell(value, column = {}) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? { type: 'n', value } : null;
  if (typeof value === 'boolean') return { type: 'b', value };
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const timed = value.getHours() || value.getMinutes() || value.getSeconds();
    return { type: 'n', value: excelDate(value), style: timed ? STYLE.dateTime : STYLE.date };
  }
  if (typeof value === 'string') {
    if ((column.type === 'number' || column.type === 'range') && value.trim() !== ''
      && Number.isFinite(Number(value))) return { type: 'n', value: Number(value) };
    const match = (column.type === 'date' || column.type === 'datetime-local') && DATE_TEXT.exec(value);
    if (match) {
      const [, year, month, day, hours = '0', minutes = '0', seconds = '0'] = match;
      const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hours),
        Number(minutes), Number(seconds));
      if (date.getMonth() === Number(month) - 1) {
        return { type: 'n', value: excelDate(date), style: match[4] ? STYLE.dateTime : STYLE.date };
      }
    }
  }
  const text = asText(value).slice(0, MAX_TEXT);
  return text ? { type: 's', value: text } : null;
}

function cellXml(cell, ref, style) {
  const s = style ?? cell.style;
  const styleAttr = s ? ` s="${s}"` : '';
  if (cell.type === 'n') return `<c r="${ref}"${styleAttr}><v>${cell.value}</v></c>`;
  if (cell.type === 'b') return `<c r="${ref}" t="b"${styleAttr}><v>${cell.value ? 1 : 0}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
}

const displayLength = (cell) => {
  if (!cell) return 0;
  if (cell.style === STYLE.date) return 10;
  if (cell.style === STYLE.dateTime) return 16;
  return Math.max(...String(cell.value).split('\n').map((line) => line.length));
};

/** The bold last row: totals as numbers or text, the label in the first column without one. */
function totalsCells(columns, totalsRow, totalLabel) {
  const isTotal = (column) => Boolean(column.total) || Object.hasOwn(totalsRow, column.field);
  const labelIndex = columns.findIndex((column) => !isTotal(column));
  return columns.map((column, index) => {
    if (!isTotal(column)) return index === labelIndex && totalLabel ? { type: 's', value: String(totalLabel) } : null;
    const value = totalsRow[column.field];
    if (typeof value === 'number' && Number.isFinite(value)) return { type: 'n', value };
    return value == null ? null : { type: 's', value: String(value) };
  });
}

function sheetXml(rows, columns, { totalsRow, totalLabel } = {}) {
  const widths = columns.map(() => 8);
  const lines = [];
  const header = columns.map((column) => ({ type: 's', value: String(column.headerName ?? column.field) }));
  const allRows = [header, ...rows.map((row) => columns.map((column) => xlsxCell(row?.[column.field], column)))];
  if (totalsRow) allRows.push(totalsCells(columns, totalsRow, totalLabel));
  const boldRows = new Set([0, totalsRow ? allRows.length - 1 : -1]);
  allRows.forEach((cells, rowIndex) => {
    const xml = cells.map((cell, columnIndex) => {
      if (!cell) return '';
      widths[columnIndex] = Math.max(widths[columnIndex], Math.min(60, displayLength(cell) + 2));
      return cellXml(cell, `${columnName(columnIndex)}${rowIndex + 1}`, boldRows.has(rowIndex) ? STYLE.header : undefined);
    }).join('');
    lines.push(`<row r="${rowIndex + 1}">${xml}</row>`);
  });
  const cols = columns.length ? `<cols>${widths.map((width, index) =>
    `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>` : '';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    + `${cols}<sheetData>${lines.join('')}</sheetData></worksheet>`;
}

const safeSheetName = (name) => (String(name ?? '').replace(/[[\]:*?/\\]/g, ' ').trim() || 'Datos').slice(0, 31);

function parts(rows, columns, sheetName, totals) {
  const main = 'http://schemas.openxmlformats.org';
  return {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + `<Types xmlns="${main}/package/2006/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + `<Relationships xmlns="${main}/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="${main}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`
      + '</Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + `<workbook xmlns="${main}/spreadsheetml/2006/main" xmlns:r="${main}/officeDocument/2006/relationships">`
      + `<sheets><sheet name="${escapeXml(safeSheetName(sheetName))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + `<Relationships xmlns="${main}/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="${main}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>`
      + `<Relationship Id="rId2" Type="${main}/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      + '</Relationships>',
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + `<styleSheet xmlns="${main}/spreadsheetml/2006/main">`
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
      + '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
      + '<xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
      + '</styleSheet>',
    'xl/worksheets/sheet1.xml': sheetXml(rows, columns, totals)
  };
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

/** A zip archive with stored (uncompressed) entries. */
export function zipStore(files) {
  const encoder = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const data = typeof content === 'string' ? encoder.encode(content) : content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, 0, true);
    local.setUint16(12, 0x21, true); // 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, 0, true);
    entry.setUint16(14, 0x21, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = central.reduce((total, part) => total + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  const count = Object.keys(files).length;
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return [...chunks, ...central, new Uint8Array(end.buffer)];
}

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * An Excel file with one sheet: a bold, frozen header row and one row per item. Numbers,
 * booleans, Date values and date columns keep their type; everything else is text.
 */
export function toXlsx(rows, columns, { sheetName = 'Datos', totalsRow, totalLabel } = {}) {
  return new Blob(zipStore(parts(rows ?? [], columns ?? [], sheetName, { totalsRow, totalLabel })), { type: XLSX_TYPE });
}

// ---- Reading ----

const unescapeXml = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, code) => {
  const lower = code.toLowerCase();
  if (lower[0] === '#') {
    const point = lower[1] === 'x' ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
    return Number.isFinite(point) ? String.fromCodePoint(point) : match;
  }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[lower];
});

// Tags may carry a namespace prefix such as x:c.
const tag = (name) => `(?:[\\w.-]+:)?${name}`;
const attribute = (source, name) => {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(source);
  return match ? unescapeXml(match[1]) : undefined;
};
/** The text of every <t> inside a fragment, which joins rich-text runs. */
const textOf = (fragment) => [...fragment.matchAll(new RegExp(`<${tag('t')}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag('t')}>`, 'g'))]
  .map((match) => unescapeXml(match[1])).join('');

async function inflate(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('DecompressionStream');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Reads a zip archive into { name: bytes } for the entries `wanted` accepts. */
export async function unzip(buffer, wanted = () => true) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error('zip');
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const files = {};
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('zip');
    const method = view.getUint16(offset + 10, true);
    const compressed = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;
    if (!wanted(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + compressed);
    if (method === 0) files[name] = data;
    else if (method === 8) files[name] = await inflate(data);
    else throw new Error('zip');
  }
  return files;
}

// Built-in number formats that show dates or times.
const DATE_FORMAT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
const isDateFormat = (code) => {
  const plain = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
  return /[dmyhs]/i.test(plain) && !/^[#0.,%\s]*$/.test(plain);
};

/** A Date for an Excel serial day, read as the local clock time it shows. */
const fromSerial = (serial, base1904) => {
  const days = serial + (base1904 ? 1462 : 0);
  const utc = Math.round((days - 25569) * 86400000);
  const date = new Date(utc);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
};

const columnIndex = (ref) => {
  const letters = /^[A-Z]+/i.exec(ref ?? '')?.[0]?.toUpperCase() ?? '';
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
};

/**
 * Reads the first sheet of an .xlsx file into rows of values: text, numbers, booleans and Date
 * objects for cells formatted as dates. Empty cells are null.
 */
export async function fromXlsx(file) {
  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  const decoder = new TextDecoder();
  const files = await unzip(buffer, (name) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(name));
  const text = (name) => (files[name] ? decoder.decode(files[name]) : '');
  const workbook = text('xl/workbook.xml');
  const base1904 = /date1904="(1|true)"/.test(workbook);
  const firstSheet = new RegExp(`<${tag('sheet')}\\s[^>]*>`).exec(workbook)?.[0] ?? '';
  const relationId = attribute(firstSheet, '(?:[\\w]+:)?id');
  const relation = [...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s[^>]*>/g)]
    .map((match) => match[0]).find((item) => attribute(item, 'Id') === relationId);
  const target = attribute(relation ?? '', 'Target');
  const sheetName = target ? (target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`)
    : Object.keys(files).find((name) => name.startsWith('xl/worksheets/'));
  const sheet = text(sheetName);
  if (!sheet) throw new Error('sheet');

  const shared = [...text('xl/sharedStrings.xml').matchAll(new RegExp(`<${tag('si')}>([\\s\\S]*?)</${tag('si')}>`, 'g'))]
    .map((match) => textOf(match[1]));
  const styles = text('xl/styles.xml');
  const customFormats = new Map([...styles.matchAll(new RegExp(`<${tag('numFmt')}\\s[^>]*>`, 'g'))]
    .map((match) => [Number(attribute(match[0], 'numFmtId')), attribute(match[0], 'formatCode') ?? '']));
  const cellXfs = new RegExp(`<${tag('cellXfs')}[^>]*>([\\s\\S]*?)</${tag('cellXfs')}>`).exec(styles)?.[1] ?? '';
  const dateStyles = [...cellXfs.matchAll(new RegExp(`<${tag('xf')}\\s[^>]*>`, 'g'))].map((match) => {
    const id = Number(attribute(match[0], 'numFmtId') ?? 0);
    return DATE_FORMAT_IDS.has(id) || (customFormats.has(id) && isDateFormat(customFormats.get(id)));
  });

  const rows = [];
  const rowPattern = new RegExp(`<${tag('row')}(\\s[^>]*)?>([\\s\\S]*?)</${tag('row')}>`, 'g');
  const cellPattern = new RegExp(`<${tag('c')}(\\s[^>]*?)(?:/>|>([\\s\\S]*?)</${tag('c')}>)`, 'g');
  for (const rowMatch of sheet.matchAll(rowPattern)) {
    const rowNumber = Number(attribute(rowMatch[1] ?? '', 'r')) || rows.length + 1;
    const cells = [];
    for (const cellMatch of rowMatch[2].matchAll(cellPattern)) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] ?? '';
      const ref = attribute(attrs, 'r');
      const index = ref ? columnIndex(ref) : cells.length;
      const type = attribute(attrs, 't') ?? 'n';
      const raw = new RegExp(`<${tag('v')}>([\\s\\S]*?)</${tag('v')}>`).exec(body)?.[1];
      let value = null;
      if (type === 's') value = raw == null ? null : shared[Number(raw)] ?? null;
      else if (type === 'inlineStr') value = textOf(body);
      else if (type === 'b') value = raw == null ? null : raw.trim() === '1';
      else if (type === 'str' || type === 'e') value = raw == null ? null : unescapeXml(raw);
      else if (raw != null && raw.trim() !== '') {
        const number = Number(raw);
        value = dateStyles[Number(attribute(attrs, 's') ?? 0)] ? fromSerial(number, base1904) : number;
      }
      cells[index] = value;
    }
    rows[rowNumber - 1] = Array.from(cells, (value) => value ?? null);
  }
  return Array.from(rows, (cells) => cells ?? []).filter((cells) =>
    cells.some((value) => value !== null && value !== ''));
}
