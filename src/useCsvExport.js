import { useState } from 'react';
import { downloadBlob, downloadCsv, toCsv } from './csv.js';

/** Export state; the table decides which rows and columns go out. */
export function useCsvExport({ csvExport, words, printDefaults }) {
  // The format being exported, or '' when idle.
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  // What the hidden print frame shows; a new job replaces the previous one.
  const [printJob, setPrintJob] = useState(null);
  const print = (rows, columns) => setPrintJob({ id: Date.now(), rows, columns,
    title: csvExport.print?.title ?? printDefaults.title, orientation: csvExport.print?.orientation,
    locale: printDefaults.locale });

  const runExport = async ({ format = 'csv', scope, rows, columns, context }) => {
    if (exporting) return;
    setExportError('');
    setExporting(format);
    try {
      rows = typeof rows === 'function' ? await rows() : rows;
      if (csvExport.onExport) {
        const result = await csvExport.onExport(rows, { format, scope, columns, ...context });
        if (format === 'print' && Array.isArray(result)) print(result, columns);
        else if (format === 'print' && result == null) print(rows, columns);
        else if (result instanceof Blob) downloadBlob(result, csvExport.filename, format === 'print' ? 'pdf' : format);
        else if (result?.blob instanceof Blob) {
          if (result.filename) downloadBlob(result.blob, result.filename, null);
          else downloadBlob(result.blob, csvExport.filename, format === 'print' ? 'pdf' : format);
        }
      } else if (format === 'print') print(rows, columns);
      else if (format === 'xlsx') {
        // Loaded only when someone exports to Excel.
        const { toXlsx } = await import('./xlsx.js');
        downloadBlob(toXlsx(rows, columns, { sheetName: csvExport.sheetName }), csvExport.filename, 'xlsx');
      } else downloadCsv(toCsv(rows, columns), csvExport.filename);
    } catch (cause) {
      setExportError(cause?.message || words.exportError);
    } finally {
      setExporting('');
    }
  };

  return { exporting, exportError, runExport, printJob, endPrint: () => setPrintJob(null) };
}
