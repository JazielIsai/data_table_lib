import type { TableImageLoader, TableImageValue } from './index';

/** Cloudinary: relative sources are public ids; absolute URLs are fetched. Automatic format and quality. */
export function cloudinaryLoader(options: { cloudName: string; transformations?: string }): TableImageLoader;
/** Imgix: relative sources are paths on `domain`; absolute URLs keep their host. */
export function imgixLoader(options?: { domain?: string; params?: Record<string, string | number> }): TableImageLoader;
/** A Next.js app's /_next/image optimizer, without the next/image component. */
export function nextImageLoader(options?: { path?: string; quality?: number; sizes?: number[] }): TableImageLoader;
/** Any CDN: a template with {src}, {width} and {quality}, or a loader function. */
export function urlLoader(template: string | TableImageLoader, options?: { quality?: number }): TableImageLoader;

export interface TableUploadContext<Row = unknown> {
  row: Row;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}
/** Sends the file with XMLHttpRequest (with progress) and resolves to the cell value. */
export function xhrUpload<Row = unknown>(options: {
  url: string | ((file: File, row: Row) => string | Promise<string>);
  method?: string;
  fieldName?: string;
  headers?: Record<string, string> | ((file: File, row: Row) => Record<string, string>);
  fields?: Record<string, string | Blob> | ((file: File, row: Row) => Record<string, string | Blob>);
  /** Sends this instead of a form, e.g. the bare file for a presigned S3 PUT. */
  body?: (file: File, row: Row) => XMLHttpRequestBodyInit;
  parse?: (response: unknown, request: XMLHttpRequest) => string | TableImageValue;
  withCredentials?: boolean;
}): (file: File, context: TableUploadContext<Row>) => Promise<string | TableImageValue>;
/** Unsigned Cloudinary upload; resolves to { src, width, height } ready for cloudinaryLoader. */
export function cloudinaryUpload(options: { cloudName: string; uploadPreset: string; folder?: string;
  tags?: string | string[]; publicIds?: boolean }): (file: File, context: TableUploadContext) => Promise<TableImageValue>;
