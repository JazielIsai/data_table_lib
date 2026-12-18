// Ready-made image loaders: ({ src, width, quality }) => url, the same shape as next/image's loader.

const absolute = (src) => /^[a-z][a-z\d+.-]*:/i.test(src) || src.startsWith('//');
const join = (base, path) => `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;

/**
 * Cloudinary. Relative sources are public ids in your cloud; absolute URLs go through «fetch».
 * Format and quality are automatic unless a quality is given.
 */
export function cloudinaryLoader({ cloudName, transformations = '' } = {}) {
  if (!cloudName) throw new Error('cloudinaryLoader: cloudName is required');
  return ({ src, width, quality }) => {
    const options = ['f_auto', `q_${quality ?? 'auto'}`, 'c_limit', `w_${width}`, transformations].filter(Boolean).join(',');
    const kind = absolute(src) ? 'fetch' : 'upload';
    const path = absolute(src) ? encodeURIComponent(src) : src.replace(/^\/+/, '');
    return `https://res.cloudinary.com/${cloudName}/image/${kind}/${options}/${path}`;
  };
}

/** Imgix. Relative sources are paths on your imgix domain; absolute URLs keep their host. */
export function imgixLoader({ domain, params = {} } = {}) {
  return ({ src, width, quality }) => {
    const base = absolute(src) ? src : join(domain ? (/^https?:\/\//.test(domain) ? domain : `https://${domain}`) : '', src);
    const url = new URL(base, 'http://relative.invalid');
    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'max');
    url.searchParams.set('w', String(width));
    if (quality) url.searchParams.set('q', String(quality));
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    return url.origin === 'http://relative.invalid' ? `${url.pathname}${url.search}` : url.toString();
  };
}

/**
 * The image optimizer of a Next.js app (/_next/image), without the next/image component.
 * Widths are rounded up to Next's default deviceSizes and imageSizes, which it accepts.
 */
export function nextImageLoader({ path = '/_next/image', quality: defaultQuality = 75,
  sizes = [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840] } = {}) {
  const allowed = [...sizes].sort((left, right) => left - right);
  return ({ src, width, quality }) => {
    const size = allowed.find((item) => item >= width) ?? allowed[allowed.length - 1];
    return `${path}?url=${encodeURIComponent(src)}&w=${size}&q=${quality ?? defaultQuality}`;
  };
}

/**
 * Any CDN with width parameters: a template with {src}, {width} and {quality}, or a function.
 * Example: urlLoader('https://example.com/cdn-cgi/image/width={width},format=auto/{src}')
 */
export function urlLoader(template, { quality: defaultQuality = 75 } = {}) {
  if (typeof template === 'function') return template;
  return ({ src, width, quality }) => template
    .replaceAll('{src}', absolute(src) ? encodeURI(src) : src.replace(/^\/+/, ''))
    .replaceAll('{width}', String(width))
    .replaceAll('{quality}', String(quality ?? defaultQuality));
}
