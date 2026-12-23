import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { imageDetails } from './ImageCell.jsx';
import { printText } from './printText.js';
import { formatTotal } from './totals.js';

const IMAGE_WAIT = 5000;

const pageStyle = (orientation) => `
@page { size: A4 ${orientation}; margin: 12mm; }
* { box-sizing: border-box; }
html { color: #111; background: #fff; font: 10pt/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; }
header { margin-bottom: 8pt; }
h1 { margin: 0 0 2pt; font-size: 15pt; }
header p { margin: 0; color: #555; font-size: 9pt; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }
th, td { padding: 4pt 6pt; border-bottom: 0.5pt solid #bbb; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { border-bottom: 1pt solid #333; font-weight: 600; background: #f2f2f2; }
tbody tr:nth-child(even) td { background: #fafafa; }
.dt-print-number { text-align: right; font-variant-numeric: tabular-nums; }
.dt-print-total td { font-weight: 600; border-top: 1pt solid #333; border-bottom: 0; background: #fff; }
img { display: block; width: 48pt; height: 48pt; object-fit: cover; border-radius: 3pt; }
`;

/** Waits for every image in the document to load or fail, up to a limit. */
function imagesReady(doc) {
  const pending = [...doc.images].filter((image) => !image.complete);
  if (!pending.length) return Promise.resolve();
  return Promise.race([
    Promise.all(pending.map((image) => new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
    }))),
    new Promise((resolve) => window.setTimeout(resolve, IMAGE_WAIT))
  ]);
}

function PrintDocument({ job, words }) {
  const { rows, columns, title, locale, totalsRow, totalLabel } = job;
  const date = new Date().toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' });
  // Columns of plain numbers line up on the right, header included.
  const numeric = new Set(columns.filter((column) => !column.renderCell && !column.options?.length
    && rows.some((row) => typeof row?.[column.field] === 'number')
    && rows.every((row) => row?.[column.field] == null || typeof row[column.field] === 'number'))
    .map((column) => column.field));
  return <>
    <header>
      {title && <h1>{title}</h1>}
      <p>{words.printSummary(rows.length, date)}</p>
    </header>
    <table>
      <thead><tr>{columns.map((column) =>
        <th key={column.field} scope="col" className={numeric.has(column.field) ? 'dt-print-number' : undefined}>
          {column.headerName ?? column.field}</th>)}</tr></thead>
      <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{columns.map((column) => {
        const value = row?.[column.field];
        if (column.renderCell) return <td key={column.field}>{column.renderCell(value, row, rowIndex)}</td>;
        if (column.type === 'image') {
          const { source, srcSet, alt } = imageDetails(value, row, column, words, 'print');
          return <td key={column.field}>{source ? <img src={source} srcSet={srcSet} alt={alt} /> : null}</td>;
        }
        return <td key={column.field} className={numeric.has(column.field) ? 'dt-print-number' : undefined}>
          {printText(value, column, words, locale)}</td>;
      })}</tr>)}</tbody>
      {totalsRow && <PrintTotals {...{ columns, totalsRow, totalLabel, locale, numeric }} />}
    </table>
  </>;
}

function PrintTotals({ columns, totalsRow, totalLabel, locale, numeric }) {
  const isTotal = (column) => Boolean(column.total) || Object.hasOwn(totalsRow, column.field);
  const labelIndex = columns.findIndex((column) => !isTotal(column));
  return <tfoot><tr className="dt-print-total">{columns.map((column, index) =>
    <td key={column.field} className={isTotal(column) || numeric.has(column.field) ? 'dt-print-number' : undefined}>
      {isTotal(column) ? formatTotal(totalsRow[column.field], column, locale) : index === labelIndex ? totalLabel : null}
    </td>)}</tr></tfoot>;
}

/** Prints a job from a hidden frame, so the page itself (pagination, virtual rows) does not matter. */
export function PrintFrame({ job, words, onDone }) {
  const frameRef = useRef(null);
  const [body, setBody] = useState(null);
  const done = useRef(onDone);
  done.current = onDone;
  const orientation = job.orientation === 'portrait' || job.orientation === 'landscape'
    ? job.orientation : job.columns.length > 6 ? 'landscape' : 'portrait';

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return undefined;
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    doc.close();
    doc.documentElement.lang = job.locale;
    doc.title = job.title || words.exportPrint;
    const style = doc.createElement('style');
    style.textContent = pageStyle(orientation);
    doc.head.append(style);
    setBody(doc.body);
    return undefined;
  }, []);

  useEffect(() => {
    if (!body) return undefined;
    let active = true;
    const view = frameRef.current.contentWindow;
    const finish = () => { if (active) { active = false; done.current(); } };
    imagesReady(body.ownerDocument).then(() => {
      if (!active) return;
      view.addEventListener('afterprint', finish, { once: true });
      view.focus();
      view.print();
    });
    return () => { active = false; };
  }, [body]);

  // If a browser never sends afterprint, the frame stays hidden until the next print replaces it.
  return <>
    <iframe ref={frameRef} title={words.exportPrint} aria-hidden="true" tabIndex={-1}
      className="dt-print-frame" />
    {body && createPortal(<PrintDocument job={job} words={words} />, body)}
  </>;
}
