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

// ---- Uploading ----

/**
 * Sends a file with XMLHttpRequest, which reports upload progress (fetch does not).
 * `parse(response, xhr)` turns the response into the cell value; by default it reads
 * a JSON body's `url`, `secure_url`, `location` or `src`, or uses the text as the URL.
 */
export function xhrUpload({ url, method = 'POST', fieldName = 'file', headers = {}, fields = {},
  body: makeBody, parse, withCredentials = false } = {}) {
  if (!url) throw new Error('xhrUpload: url is required');
  return (file, { row, onProgress, signal } = {}) => new Promise((resolve, reject) => {
    const target = typeof url === 'function' ? url(file, row) : url;
    Promise.resolve(target).then((address) => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const request = new XMLHttpRequest();
      request.open(method, address);
      request.withCredentials = withCredentials;
      const extra = typeof headers === 'function' ? headers(file, row) : headers;
      for (const [name, value] of Object.entries(extra ?? {})) request.setRequestHeader(name, value);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      };
      request.onload = () => {
        if (request.status < 200 || request.status >= 300) {
          let message = '';
          try { message = JSON.parse(request.responseText)?.error?.message ?? ''; } catch { /* not JSON */ }
          reject(new Error(message || `HTTP ${request.status}`));
          return;
        }
        let response = request.responseText;
        try { response = JSON.parse(response); } catch { /* plain text */ }
        try {
          resolve(parse ? parse(response, request)
            : typeof response === 'string' ? response.trim()
              : response?.url ?? response?.secure_url ?? response?.location ?? response?.src ?? response);
        } catch (cause) {
          reject(cause);
        }
      };
      request.onerror = () => reject(new Error('Network error'));
      request.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
      signal?.addEventListener('abort', () => request.abort(), { once: true });
      let payload;
      if (makeBody) payload = makeBody(file, row);
      else {
        payload = new FormData();
        for (const [name, value] of Object.entries(typeof fields === 'function' ? fields(file, row) : fields)) {
          payload.append(name, value);
        }
        payload.append(fieldName, file);
      }
      request.send(payload);
    }, reject);
  });
}

/**
 * Unsigned upload to Cloudinary with an upload preset. Resolves to { src, width, height }:
 * the full URL, or with publicIds the public id, which cloudinaryLoader on the same cloud resizes.
 */
export function cloudinaryUpload({ cloudName, uploadPreset, folder, tags, publicIds = false } = {}) {
  if (!cloudName || !uploadPreset) throw new Error('cloudinaryUpload: cloudName and uploadPreset are required');
  return xhrUpload({
    url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { upload_preset: uploadPreset, ...(folder ? { folder } : {}),
      ...(tags ? { tags: [].concat(tags).join(',') } : {}) },
    parse: (response) => ({
      src: publicIds && response.public_id
        ? `${response.public_id}${response.format ? `.${response.format}` : ''}` : response.secure_url,
      width: response.width, height: response.height
    })
  });
}
