import { GALLERY_SIZES, loaderSources } from './imageSources.js';
import { useCallback, useState } from 'react';

/**
 * Tracks whether a photo is still loading, so it can show a placeholder shimmer and
 * fade in once ready. A photo already in the browser cache skips the fade.
 */
export function useImageLoad(source, srcSet) {
  const key = `${source ?? ''} ${srcSet ?? ''}`;
  const [state, setState] = useState({ key, status: 'loading' });
  // A new source starts over without an extra render pass or effect.
  const status = state.key === key ? state.status : 'loading';
  const ref = useCallback((node) => {
    if (node?.complete && node.naturalWidth > 0) setState({ key, status: 'cached' });
  }, [key]);
  const className = status === 'loading' ? 'dt-image-loading'
    : status === 'loaded' ? 'dt-image-loaded' : '';
  return { status, ref, className,
    onLoad: () => setState((current) => current.key === key && current.status === 'cached'
      ? current : { key, status: 'loaded' }),
    onError: () => setState({ key, status: 'failed' }) };
}

export function imageDetails(value, row, column, labels, target) {
  return loaderSources(baseDetails(value, row, column, labels), column.imageLoader, target);
}

function baseDetails(value, row, column, labels) {
  const source = typeof value === 'string' ? value : value?.src;
  const configuredAlt = typeof column.imageAlt === 'function'
    ? column.imageAlt(value, row) : column.imageAlt;
  const alt = configuredAlt ?? value?.alt
    ?? (row?.name ? (labels?.imageAlt?.(row.name) ?? `Foto de ${row.name}`)
      : column.headerName ?? column.field);
  return { source, alt,
    srcSet: typeof value === 'string' ? undefined : value?.srcSet,
    sizes: typeof value === 'string' ? undefined : value?.sizes,
    width: typeof value === 'string' ? undefined : value?.width,
    height: typeof value === 'string' ? undefined : value?.height };
}

export function ImageCell({ value, row, column, view, onOpen, openLabel, labels }) {
  const { source, alt, srcSet, sizes, width, height } = imageDetails(value, row, column, labels, view);
  const load = useImageLoad(source, srcSet);

  if (!source || load.status === 'failed') {
    return <span className={`dt-image-placeholder dt-image-${view}`}>
      {column.imageFallback ?? labels?.imageFallback ?? 'Sin foto'}
    </span>;
  }

  const photo = <img ref={load.ref} className={`dt-image dt-image-${view} ${load.className}`.trim()}
    src={source} alt={alt}
    srcSet={srcSet} sizes={srcSet && !/\s\d+(\.\d+)?x(,|$)/.test(srcSet) ? sizes ?? (view === 'gallery'
      ? GALLERY_SIZES
      : view === 'avatar' ? '42px' : view === 'thumbnail' ? '64px' : '96px') : undefined}
    width={width} height={height}
    loading="lazy" decoding="async"
    style={{ objectFit: column.imageFit ?? 'cover', objectPosition: column.imagePosition ?? 'center' }}
    onLoad={load.onLoad} onError={load.onError} />;
  return onOpen
    ? <button type="button" className="dt-image-trigger" aria-label={openLabel(alt)}
        onClick={onOpen}>{photo}</button>
    : photo;
}
