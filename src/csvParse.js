/** The separator used most on the first line outside quotes: comma, semicolon or tab. */
function detectDelimiter(text) {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && char in counts) counts[char] += 1;
  }
  const [best, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count > 0 ? best : ',';
}

/**
 * Reads CSV text into rows of strings. Handles quotes, line breaks inside quotes, a byte order mark,
 * and comma, semicolon (Excel in Spanish) or tab separators. The apostrophe our export puts before
 * = + - @ is removed again.
 */
export function parseCsv(text, { delimiter } = {}) {
  const source = String(text ?? '').replace(/^\uFEFF/, '');
  const separator = delimiter ?? detectDelimiter(source);
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let wasQuoted = false;
  const endCell = () => {
    row.push(/^'[\s\u0000-\u001f]*[=+\-@]/.test(cell) ? cell.slice(1) : cell);
    cell = '';
    wasQuoted = false;
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === '') {
      quoted = true;
      wasQuoted = true;
    } else if (char === separator) endCell();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      endRow();
    } else cell += char;
  }
  if (cell !== '' || row.length || wasQuoted) endRow();
  // Blank lines carry nothing to import.
  return rows.filter((cells) => cells.some((value) => value !== ''));
}
