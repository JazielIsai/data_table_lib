import { useState } from 'react';
import { downloadBlob, downloadCsv, toCsv } from './csv.js';

/** Export state; the table decides which rows and columns go out. */
export function useCsvExport({ csvExport, words, printDefaults }) {
  // The format being exported, or '' when idle.
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  // What the hidden print frame shows; a new job replaces the previous one.
  const [printJob, setPrintJob] = useState(null);
  const print = (rows, columns, totals) => setPrintJob({ id: Date.now(), rows, columns, ...totals,
    title: csvExport.print?.title ?? printDefaults.title, orientation: csvExport.print?.orientation,
    locale: printDefaults.locale });

  // totals: { of(rows), label(count) } when some column has a total; computed on the rows that go out.
  const runExport = async ({ format = 'csv', scope, rows, columns, context, totals }) => {
    const totalsFor = (list) => totals
      ? { totalsRow: totals.of(list), totalLabel: totals.label(list.length) } : {};
    if (exporting) return;
    setExportError('');
    setExporting(format);
    try {
      rows = typeof rows === 'function' ? await rows() : rows;
      if (csvExport.onExport) {
        const result = await csvExport.onExport(rows, { format, scope, columns, ...context,
          ...(totals ? { totals: totals.of(rows) } : {}) });
        if (format === 'print' && Array.isArray(result)) print(result, columns, totalsFor(result));
        else if (format === 'print' && result == null) print(rows, columns, totalsFor(rows));
        else if (result instanceof Blob) downloadBlob(result, csvExport.filename, format === 'print' ? 'pdf' : format);
        else if (result?.blob instanceof Blob) {
          if (result.filename) downloadBlob(result.blob, result.filename, null);
          else downloadBlob(result.blob, csvExport.filename, format === 'print' ? 'pdf' : format);
        }
      } else if (format === 'print') print(rows, columns, totalsFor(rows));
      else if (format === 'xlsx') {
        // Loaded only when someone exports to Excel.
        const { toXlsx } = await import('./xlsx.js');
        const { totalsRow, totalLabel } = totalsFor(rows);
        downloadBlob(toXlsx(rows, columns, { sheetName: csvExport.sheetName, totalsRow,
          totalLabel: typeof totalLabel === 'string' ? totalLabel : totals?.plainLabel(rows.length) }),
        csvExport.filename, 'xlsx');
      } else downloadCsv(toCsv(rows, columns), csvExport.filename);
    } catch (cause) {
      setExportError(cause?.message || words.exportError);
    } finally {
      setExporting('');
    }
  };

  return { exporting, exportError, runExport, printJob, endPrint: () => setPrintJob(null) };
}
