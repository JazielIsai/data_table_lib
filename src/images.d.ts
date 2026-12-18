import type { TableImageLoader } from './index';

/** Cloudinary: relative sources are public ids; absolute URLs are fetched. Automatic format and quality. */
export function cloudinaryLoader(options: { cloudName: string; transformations?: string }): TableImageLoader;
/** Imgix: relative sources are paths on `domain`; absolute URLs keep their host. */
export function imgixLoader(options?: { domain?: string; params?: Record<string, string | number> }): TableImageLoader;
/** A Next.js app's /_next/image optimizer, without the next/image component. */
export function nextImageLoader(options?: { path?: string; quality?: number; sizes?: number[] }): TableImageLoader;
/** Any CDN: a template with {src}, {width} and {quality}, or a loader function. */
export function urlLoader(template: string | TableImageLoader, options?: { quality?: number }): TableImageLoader;
