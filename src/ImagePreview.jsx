import { useEffect, useRef } from 'react';
import { useImageLoad } from './ImageCell.jsx';
import { PREVIEW_SIZES } from './imageSources.js';

const previewSizes = PREVIEW_SIZES;

function PreviewPhoto({ entry }) {
  const load = useImageLoad(entry.source, entry.srcSet);
  return <img ref={load.ref} className={load.className || undefined}
    src={entry.source} srcSet={entry.srcSet}
    sizes={entry.srcSet ? previewSizes : undefined}
    width={entry.width} height={entry.height} alt={entry.alt}
    onLoad={load.onLoad} onError={load.onError} />;
}

/** Warms the browser cache so the next or previous photo shows without waiting. */
function preload(entry) {
  if (!entry || typeof window === 'undefined' || typeof window.Image !== 'function') return;
  const image = new window.Image();
  if (entry.srcSet) {
    image.sizes = previewSizes;
    image.srcset = entry.srcSet;
  }
  image.src = entry.source;
}

export function ImagePreview({ entries, index, onMove, onClose, labels }) {
  const dialogRef = useRef(null);
  const entry = entries[index] ?? null;
  const previous = entries[index - 1];
  const next = entries[index + 1];
  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
  };

  useEffect(() => {
    if (!entry || !dialogRef.current || dialogRef.current.open) return;
    dialogRef.current.showModal?.();
  }, [entry]);
  useEffect(() => {
    // Reaching the first or last photo disables the button that had focus; keep focus inside.
    const active = document.activeElement;
    if (!dialogRef.current?.open || !(active?.disabled || active === document.body)) return;
    dialogRef.current.querySelector('.dt-image-dialog-actions button:not(:disabled)')?.focus();
  }, [index]);
  useEffect(() => {
    preload(previous);
    preload(next);
  }, [previous?.source, next?.source]);

  if (!entry) return null;

  const onKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' && previous) {
      event.preventDefault();
      onMove(index - 1);
    } else if (event.key === 'ArrowRight' && next) {
      event.preventDefault();
      onMove(index + 1);
    }
  };

  return <dialog ref={dialogRef} className="dt-image-dialog" aria-label={labels.imagePreview}
    onClose={onClose} onKeyDown={onKeyDown}>
    <div className="dt-image-dialog-header">
      <strong>{entry.alt}</strong>
      <button type="button" className="dt-button" onClick={close}
        aria-label={labels.imageClose}>×</button>
    </div>
    <PreviewPhoto key={`${entry.source} ${entry.srcSet ?? ''}`} entry={entry} />
    <div className="dt-image-dialog-actions">
      <button type="button" className="dt-button" disabled={!previous}
        onClick={() => onMove(index - 1)}>{labels.imagePrevious}</button>
      {entries.length > 1 && <span className="dt-image-counter" aria-live="polite">
        {labels.imageCounter(index + 1, entries.length)}</span>}
      <button type="button" className="dt-button" disabled={!next}
        onClick={() => onMove(index + 1)}>{labels.imageNext}</button>
    </div>
  </dialog>;
}
