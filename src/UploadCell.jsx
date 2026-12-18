import { useRef, useState } from 'react';
import { ImageCell } from './ImageCell.jsx';

const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');

/** An editable photo: drop an image or choose one, see it at once, follow the upload. */
export function UploadCell({ value, row, column, view, onOpen, openLabel, words, label, disabled, upload }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const state = upload.state;
  const uploading = state?.status === 'uploading';
  const shown = state?.preview ? { src: state.preview, alt: words.uploadPreview(label) } : value;

  const drop = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    if (disabled) return;
    upload.start(event.dataTransfer.files?.[0]);
  };
  const dragProps = {
    onDragEnter: (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      setDragging(true);
    },
    onDragOver: (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    },
    onDrop: drop
  };
  const percent = state?.progress == null ? null : Math.round(state.progress * 100);

  return <div className={`dt-upload${dragging ? ' dt-upload-dragging' : ''}${uploading ? ' dt-upload-busy' : ''}`}
    role="group" aria-label={label} aria-busy={uploading || undefined} {...dragProps}>
    <ImageCell value={shown} row={row} column={column} view={view} onOpen={uploading ? undefined : onOpen}
      openLabel={openLabel} labels={words} />
    <div className="dt-upload-controls">
      {uploading ? <>
        <progress className="dt-upload-progress" max={1} value={state.progress ?? undefined}
          aria-label={words.uploading(label)} />
        <button type="button" className="dt-button dt-upload-button" onClick={upload.cancel}>
          {words.uploadCancel}</button>
      </> : <>
        <button type="button" className="dt-button dt-upload-button" disabled={disabled}
          onClick={() => inputRef.current?.click()}
          aria-label={`${value ? words.uploadChange : words.uploadAdd}: ${label}`}>
          {value ? words.uploadChange : words.uploadAdd}</button>
        {column.removable && value && <button type="button" className="dt-button dt-upload-button"
          disabled={disabled} onClick={upload.remove} aria-label={`${words.uploadRemove}: ${label}`}>
          {words.uploadRemove}</button>}
      </>}
    </div>
    {state?.error && <span className="dt-field-error dt-upload-error" role="alert">
      {state.error}
      {state.status === 'failed'
        ? <button type="button" className="dt-button dt-upload-button" onClick={upload.retry}>{words.retry}</button>
        : <button type="button" className="dt-button dt-upload-button" onClick={upload.dismiss}
            aria-label={words.uploadDismiss}>×</button>}
    </span>}
    <span className="dt-visually-hidden" aria-live="polite">
      {uploading ? (percent == null ? words.uploading(label) : words.uploadProgress(label, percent)) : ''}
    </span>
    <input ref={inputRef} type="file" hidden tabIndex={-1} aria-hidden="true"
      accept={column.accept ?? 'image/*'}
      onChange={(event) => { upload.start(event.target.files?.[0]); event.target.value = ''; }} />
  </div>;
}
