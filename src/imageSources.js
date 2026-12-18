// Widths a loader is asked for, by where the photo shows.
const FIXED = { avatar: 42, thumbnail: 64, large: 96, print: 96 };
const GALLERY = [160, 240, 320, 480, 640, 800, 960, 1200];
const PREVIEW = [480, 760, 1080, 1520];
export const GALLERY_SIZES = '(max-width: 640px) 100vw, 33vw';
export const PREVIEW_SIZES = '(max-width: 760px) 92vw, 760px';

/** Photos already inline or local to the page are never sent to a loader. */
const transformable = (source) => typeof source === 'string' && source !== '' && !/^(data|blob):/i.test(source);

/**
 * src, srcSet and sizes for a photo shown at `target` ('avatar', 'thumbnail', 'large', 'gallery',
 * 'preview' or 'print'), using the column's loader. Photos with their own srcSet keep it.
 */
export function loaderSources(details, loader, target) {
  if (typeof loader !== 'function' || details.srcSet || !transformable(details.source)) return details;
  const url = (width) => loader({ src: details.source, width, quality: undefined });
  if (FIXED[target]) {
    const width = FIXED[target];
    return { ...details, source: url(width), srcSet: `${url(width)} 1x, ${url(width * 2)} 2x`, sizes: undefined };
  }
  const widths = target === 'preview' ? PREVIEW : GALLERY;
  return { ...details, source: url(target === 'preview' ? 1080 : 640),
    srcSet: widths.map((width) => `${url(width)} ${width}w`).join(', '),
    sizes: details.sizes ?? (target === 'preview' ? PREVIEW_SIZES : GALLERY_SIZES) };
}
