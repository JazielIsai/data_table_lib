import { useEffect, useRef, useState } from 'react';

// Parsing and checking load only when someone imports a file.
const loadRows = () => import('./importRows.js');

const DEFAULT_MAX_SIZE = 10 * 1024 * 1024;

const formatOf = (file) => {
  const name = String(file?.name ?? '').toLowerCase();
  if (name.endsWith('.csv') || file?.type === 'text/csv') return 'csv';
  if (name.endsWith('.xlsx') || file?.type?.includes('spreadsheetml')) return 'xlsx';
  return '';
};

/** Reading a file, matching its columns, checking its rows and handing the valid ones to the app. */
export function useRowImport({ rowImport, columns, rowSchema, words }) {
  const [session, setSession] = useState(null);
  const [prepared, setPrepared] = useState(null);
  const [readError, setReadError] = useState('');
  const [importError, setImportError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const formats = rowImport?.formats?.length ? rowImport.formats : ['csv', 'xlsx'];
  const schema = rowImport?.schema ?? rowSchema;

  const openFile = async (file) => {
    setReadError('');
    if (!file) return;
    const maxSize = rowImport?.maxSize ?? DEFAULT_MAX_SIZE;
    if (file.size > maxSize) {
      setReadError(words.importTooLarge(maxSize >= 1048576 ? `${Math.round((maxSize / 1048576) * 10) / 10} MB`
        : `${Math.max(1, Math.round(maxSize / 1024))} KB`));
      return;
    }
    const format = formatOf(file);
    if (!formats.includes(format)) {
      setReadError(words.importUnsupported);
      return;
    }
    try {
      const table = format === 'csv' ? (await import('./csvParse.js')).parseCsv(await file.text())
        : await (await import('./xlsx.js')).fromXlsx(file);
      const { matchColumns } = await loadRows();
      const [first = [], ...records] = table;
      if (!records.length) {
        setReadError(words.importEmpty);
        return;
      }
      const width = Math.max(first.length, ...records.map((record) => record.length));
      const headers = Array.from({ length: width }, (_, index) => {
        const text = first[index] == null ? '' : String(first[index]).trim();
        return text || words.importColumn(index + 1);
      });
      setPrepared(null);
      setImportError('');
      setSession({ fileName: file.name, headers, records, mapping: matchColumns(headers, columns) });
    } catch {
      setReadError(words.importReadError);
    }
  };

  const mappingKey = session ? JSON.stringify(session.mapping) : '';
  useEffect(() => {
    if (!session) return undefined;
    const id = ++request.current;
    loadRows().then(({ prepareRows }) =>
      prepareRows({ records: session.records, mapping: session.mapping, columns, schema, words }))
      .then((entries) => { if (id === request.current) setPrepared(entries); });
    return undefined;
  }, [session?.records, mappingKey]);

  const changeMapping = (index, field) => setSession((current) => ({ ...current,
    // A column can be filled by one file column only.
    mapping: current.mapping.map((value, position) => position === index ? field
      : field && value === field ? '' : value) }));

  const close = () => {
    request.current += 1;
    setSession(null);
    setPrepared(null);
    setImportError('');
  };

  const confirm = async () => {
    if (!prepared || busy) return;
    const rows = prepared.filter((entry) => !Object.keys(entry.errors).length).map((entry) => entry.row);
    if (!rows.length) return;
    setBusy(true);
    setImportError('');
    try {
      await rowImport.onImport?.(rows, { fileName: session.fileName });
      close();
    } catch (cause) {
      setImportError(cause?.message || words.importFailed);
    } finally {
      setBusy(false);
    }
  };

  return { enabled: Boolean(rowImport), formats, session, prepared, readError, importError, busy,
    openFile, changeMapping, close, confirm };
}
