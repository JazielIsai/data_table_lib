import { useState } from 'react';
import { downloadBlob, downloadCsv, toCsv } from './csv.js';

/** Export state; the table decides which rows and columns go out. */
export function useCsvExport({ csvExport, words }) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const runExport = async ({ scope, rows, columns, context }) => {
    if (exporting) return;
    setExportError('');
    setExporting(true);
    try {
      rows = typeof rows === 'function' ? await rows() : rows;
      if (csvExport.onExport) {
        const result = await csvExport.onExport(rows, { scope, columns, ...context });
        if (result instanceof Blob) downloadBlob(result, csvExport.filename);
        else if (result?.blob instanceof Blob) {
          downloadBlob(result.blob, result.filename ?? csvExport.filename);
        }
      } else downloadCsv(toCsv(rows, columns), csvExport.filename);
    } catch (cause) {
      setExportError(cause?.message || words.exportError);
    } finally {
      setExporting(false);
    }
  };

  return { exporting, exportError, runExport };
}
