import { useEffect, useRef, useState } from 'react';

const DEFAULT_ACCEPT = 'image/*';
const cellKey = (rowKey, field) => `${rowKey}\u0000${field}`;

/** Does a file match an accept list such as "image/*,.heic"? */
export function accepts(file, accept = DEFAULT_ACCEPT) {
  const name = String(file?.name ?? '').toLowerCase();
  const type = String(file?.type ?? '').toLowerCase();
  return accept.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean).some((rule) =>
    rule.startsWith('.') ? name.endsWith(rule)
      : rule.endsWith('/*') ? type.startsWith(rule.slice(0, -1))
        : type === rule);
}

const megabytes = (bytes) => bytes >= 1048576 ? `${Math.round((bytes / 1048576) * 10) / 10} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/**
 * Photo uploads per cell: a local preview right away, progress, cancel and retry. A finished
 * upload goes into the row through `setValue`, like any other edit.
 */
export function usePhotoUploads({ setValue, words }) {
  const [uploads, setUploads] = useState({});
  const live = useRef({});
  const latestSetValue = useRef(setValue);
  latestSetValue.current = setValue;

  const update = (key, patch) => setUploads((current) => current[key]
    ? { ...current, [key]: { ...current[key], ...patch } } : current);
  const forget = (key) => {
    const entry = live.current[key];
    if (entry?.preview) URL.revokeObjectURL(entry.preview);
    delete live.current[key];
    setUploads((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  useEffect(() => () => {
    for (const entry of Object.values(live.current)) {
      entry.controller.abort();
      if (entry.preview) URL.revokeObjectURL(entry.preview);
    }
  }, []);

  const run = async (key, entry) => {
    const { file, column, row, id } = entry;
    try {
      const value = await column.upload(file, { row, signal: entry.controller.signal,
        onProgress: (fraction) => {
          if (live.current[key] === entry && Number.isFinite(fraction)) {
            update(key, { progress: Math.min(1, Math.max(0, fraction)) });
          }
        } });
      if (live.current[key] !== entry || entry.controller.signal.aborted) return;
      latestSetValue.current(row, column, id, value);
      forget(key);
    } catch (cause) {
      if (live.current[key] !== entry) return;
      if (entry.controller.signal.aborted) forget(key);
      else update(key, { status: 'failed', error: cause?.message || words.uploadFailed });
    }
  };

  /** Starts uploading a file for a cell, or explains why it cannot. */
  const start = (file, { row, column, id }) => {
    const key = cellKey(String(id), column.field);
    if (!file) return;
    if (!accepts(file, column.accept ?? DEFAULT_ACCEPT)) {
      setUploads((current) => ({ ...current, [key]: { status: 'rejected', error: words.uploadWrongType } }));
      return;
    }
    if (column.maxSize && file.size > column.maxSize) {
      setUploads((current) => ({ ...current, [key]: { status: 'rejected',
        error: words.uploadTooLarge(megabytes(column.maxSize)) } }));
      return;
    }
    live.current[key]?.controller.abort();
    if (live.current[key]?.preview) URL.revokeObjectURL(live.current[key].preview);
    const preview = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined;
    const entry = { file, column, row, id, preview, controller: new AbortController() };
    live.current[key] = entry;
    setUploads((current) => ({ ...current, [key]: { status: 'uploading', progress: null, preview, error: '' } }));
    run(key, entry);
  };

  const cancel = (id, column) => {
    const key = cellKey(String(id), column.field);
    live.current[key]?.controller.abort();
    forget(key);
  };

  const retry = (id, column) => {
    const key = cellKey(String(id), column.field);
    const previous = live.current[key];
    if (!previous) return;
    const entry = { ...previous, controller: new AbortController() };
    live.current[key] = entry;
    update(key, { status: 'uploading', progress: null, error: '' });
    run(key, entry);
  };

  const stateOf = (id, column) => uploads[cellKey(String(id), column.field)];
  const dismiss = (id, column) => forget(cellKey(String(id), column.field));
  /** Uploads still running in a row; saving waits for them. */
  const pending = (id) => Object.entries(uploads).some(([key, entry]) =>
    key.startsWith(`${String(id)}\u0000`) && entry.status === 'uploading');

  /** Cancelling a row's edits also stops its uploads. */
  const cancelRow = (id) => {
    for (const key of Object.keys(live.current)) {
      if (key.startsWith(`${String(id)}\u0000`)) {
        live.current[key].controller.abort();
        forget(key);
      }
    }
  };

  return { start, cancel, retry, dismiss, stateOf, pending, cancelRow };
}
