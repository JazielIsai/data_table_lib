import { useEffect, useId, useRef } from 'react';
import { importableColumns } from './importColumns.js';

const PREVIEW_ROWS = 20;
const MAX_SHOWN = 100;

function shown(value, labels) {
  if (value === true) return labels.importYes;
  if (value === false) return labels.importNo;
  if (Array.isArray(value)) return value.join(', ');
  return value == null ? '' : String(value);
}

/** Matches file columns to table columns, previews the converted rows and confirms the import. */
export function ImportDialog({ state, columns, labels }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const { session, prepared, importError, busy, changeMapping, close, confirm } = state;

  useEffect(() => {
    if (session && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal?.();
  }, [session]);

  if (!session) return null;
  const choices = importableColumns(columns);
  const byField = new Map(choices.map((column) => [String(column.field), column]));
  const mappedFields = session.mapping.filter(Boolean);
  const invalid = prepared ? prepared.filter((entry) => Object.keys(entry.errors).length) : [];
  const valid = prepared ? prepared.length - invalid.length : 0;
  // The first rows, then every row with errors, up to a limit.
  const preview = prepared ? prepared.filter((entry, index) => index < PREVIEW_ROWS
    || Object.keys(entry.errors).length).slice(0, MAX_SHOWN) : [];
  const hiddenRows = prepared ? prepared.length - preview.length : 0;
  // Messages in column order, then the ones for the whole row.
  const errorText = (errors) => Object.entries(errors).sort(([left], [right]) =>
    (left ? mappedFields.indexOf(left) : Infinity) - (right ? mappedFields.indexOf(right) : Infinity))
    .map(([field, message]) => field ? `${byField.get(field)?.headerName ?? field}: ${message}` : message)
    .join(' · ');
  const dismiss = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    close();
  };

  return <dialog ref={dialogRef} className="dt-import-dialog" aria-labelledby={titleId}
    onClose={close} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <div className="dt-import-header">
      <div>
        <h2 id={titleId}>{labels.importTitle}</h2>
        <span className="dt-import-file">{session.fileName}</span>
      </div>
      <button type="button" className="dt-button" onClick={dismiss} disabled={busy}
        aria-label={labels.importClose}>×</button>
    </div>
    <fieldset className="dt-import-mapping">
      <legend>{labels.importColumns}</legend>
      {session.headers.map((header, index) =>
        <label key={index}>
          <span>{header}</span>
          <select className="dt-control" value={session.mapping[index]} disabled={busy}
            onChange={(event) => changeMapping(index, event.target.value)}>
            <option value="">{labels.importSkip}</option>
            {choices.map((column) => <option key={column.field} value={String(column.field)}>
              {column.headerName ?? column.field}</option>)}
          </select>
        </label>)}
    </fieldset>
    <p className="dt-import-summary" role="status">
      {prepared ? labels.importSummary(valid, invalid.length) : labels.importChecking}</p>
    {prepared && mappedFields.length > 0 && <div className="dt-import-preview">
      <table>
        <thead><tr>
          <th scope="col">{labels.importLine}</th>
          {mappedFields.map((field) => <th scope="col" key={field}>
            {byField.get(field)?.headerName ?? field}</th>)}
          <th scope="col">{labels.importErrors}</th>
        </tr></thead>
        <tbody>
          {preview.map((entry) => {
            const message = errorText(entry.errors);
            return <tr key={entry.line} className={message ? 'dt-import-invalid' : undefined}>
              <th scope="row">{entry.line}</th>
              {mappedFields.map((field) => <td key={field}
                aria-invalid={entry.errors[field] ? true : undefined}>{shown(entry.row[field], labels)}</td>)}
              <td className="dt-import-error">{message}</td>
            </tr>;
          })}
        </tbody>
      </table>
      {hiddenRows > 0 && <p className="dt-import-more">{labels.importMore(hiddenRows)}</p>}
    </div>}
    {importError && <div className="dt-message dt-error" role="alert">{importError}</div>}
    <div className="dt-import-actions">
      <button type="button" className="dt-button" onClick={dismiss} disabled={busy}>
        {labels.importCancel}</button>
      <button type="button" className="dt-button dt-primary" onClick={confirm}
        disabled={busy || !prepared || valid === 0}>
        {busy ? labels.importing : labels.importConfirm(valid, invalid.length)}</button>
    </div>
  </dialog>;
}
