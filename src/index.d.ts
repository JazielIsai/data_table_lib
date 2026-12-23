import type { CSSProperties, ReactNode, ChangeEvent, MouseEvent } from 'react';

export type TableRow = object;
export type TableImageView = 'avatar' | 'thumbnail' | 'large' | 'hidden';
export type TableLayout = 'table' | 'gallery';
export interface TableGalleryOptions<Row extends TableRow = TableRow> {
  imageField?: string;
  titleField?: string;
  descriptionField?: string;
  /** auto (default) preserves each photo's natural ratio without cropping. */
  aspectRatio?: 'auto' | 'square' | 'landscape' | 'portrait';
  cardSize?: 'compact' | 'comfortable';
  renderDetails?: (row: Row, rowIndex: number) => ReactNode;
  /** Renders only the cards near the viewport. Off by default; useful from ~500 photos. */
  virtualization?: boolean | {
    /** Scroll area height in pixels. Default: 640. */
    height?: number;
    /** Estimated height of a row of cards in pixels; real rows are measured. Default: 320. */
    estimateRowHeight?: number;
    /** Extra rows of cards rendered above and below the viewport. Default: 2. */
    overscan?: number;
  };
}
export type TableActionIconName = 'view' | 'edit' | 'delete' | 'download' | 'more' | 'check' | 'close';
export interface TableImageValue {
  src: string;
  alt?: string;
  srcSet?: string;
  sizes?: string;
  width?: number;
  height?: number;
}
/** Builds the URL of a photo at a width, like next/image's loader. */
export type TableImageLoader = (image: { src: string; width: number; quality?: number }) => string;
export interface TableClassNames<Row extends TableRow = TableRow> {
  root?: string;
  toolbar?: string;
  table?: string;
  headerCell?: string | ((column: TableColumn<Row>) => string | undefined);
  row?: string | ((row: Row, index: number) => string | undefined);
  cell?: string | ((row: Row, column: TableColumn<Row>) => string | undefined);
  pagination?: string;
  footer?: string;
  detailRow?: string;
}
export interface TableOption { value: string | number; label: ReactNode }
export interface TableColumn<Row extends TableRow = TableRow> {
  field: string;
  headerName?: string;
  hidden?: boolean;
  hideable?: boolean;
  reorderable?: boolean;
  resizable?: boolean;
  pinned?: 'left' | 'right';
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  sortable?: boolean;
  filterable?: boolean;
  /** A typed filter instead of text: number range, date range or a list of options. Implies filterable. */
  filter?: FilterKind;
  searchable?: boolean;
  type?: 'text' | 'search' | 'email' | 'tel' | 'url' | 'password' | 'textarea'
    | 'date' | 'time' | 'datetime-local' | 'number' | 'range' | 'color'
    | 'file' | 'select' | 'checkbox' | 'switch' | 'radio' | 'checkbox-group'
    | 'button' | 'image';
  /** In TableEdit, false displays the value without allowing changes. */
  editable?: boolean;
  options?: TableOption[];
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  maxLength?: number;
  rows?: number;
  accept?: string;
  multiple?: boolean;
  label?: ReactNode;
  ariaLabel?: string;
  icon?: ReactNode;
  iconName?: TableActionIconName;
  iconOnly?: boolean;
  iconPosition?: 'start' | 'end';
  variant?: 'default' | 'primary' | 'danger';
  style?: CSSProperties;
  imageAlt?: string | ((value: unknown, row: Row) => string);
  imageFit?: 'cover' | 'contain';
  /** Resized copies for srcSet; overrides the table's imageLoader. null turns it off. */
  imageLoader?: TableImageLoader | null;
  /**
   * TableEdit image columns: drop or choose a photo, see it at once and follow the upload.
   * Resolve to the new cell value; call onProgress(0..1) for a progress bar; honour signal to cancel.
   */
  upload?: (file: File, context: { row: Row; onProgress: (fraction: number) => void; signal: AbortSignal })
    => Promise<string | TableImageValue>;
  /** With upload: shows «Quitar foto», which sets the value to null. */
  removable?: boolean;
  /** With upload: largest photo in bytes. */
  maxSize?: number;
  imagePosition?: CSSProperties['objectPosition'];
  imageFallback?: ReactNode;
  previewable?: boolean;
  onImageClick?: (value: TableImageValue | string | null | undefined, row: Row) => void;
  renderCell?: (value: unknown, row: Row, rowIndex: number) => ReactNode;
  sortFn?: (left: unknown, right: unknown, leftRow: Row, rightRow: Row) => number;
  filterFn?(value: unknown, filter: FilterValue, row: Row): boolean;
  validate?: (value: unknown, row: Row) => string | null | undefined;
  /**
   * A total in the footer over every filtered row, all pages included.
   * sum, avg, min and max use finite numbers (numeric strings too); count counts non-empty values.
   */
  total?: 'sum' | 'avg' | 'count' | 'min' | 'max' | ((values: unknown[], rows: Row[]) => unknown);
  /** How the total reads on screen and in print. Defaults to the table's language. */
  formatTotal?: (value: unknown) => ReactNode;
  onChange?: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>, row: Row) => void;
  /** Immediate mode: receives a boolean for checkbox/switch, an array for checkbox-group,
   * and the chosen option value for radio. Takes precedence over onChange. */
  onValueChange?: (value: unknown, row: Row,
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  onClick?: (event: MouseEvent<HTMLButtonElement>, row: Row) => void;
}
export interface TableAction<Row extends TableRow = TableRow> {
  id?: string | number;
  label?: ReactNode;
  icon?: ReactNode;
  iconName?: TableActionIconName;
  iconOnly?: boolean;
  iconPosition?: 'start' | 'end';
  variant?: 'default' | 'primary' | 'danger';
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  onClick?: (row: Row, event: MouseEvent<HTMLButtonElement>) => void;
}
export interface TableBulkAction<Row extends TableRow = TableRow>
  extends Omit<TableAction<Row>, 'onClick'> {
  onClick?: (loadedRows: Row[], selectedIds: Array<string | number>,
    event: MouseEvent<HTMLButtonElement>) => void;
}
export interface LegacyEditAction<Row extends TableRow = TableRow>
  extends Omit<TableAction<Row>, 'onClick'> {
  onClick?: (event: MouseEvent<HTMLButtonElement>, row: Row) => void;
}
export interface TableSort { field: string; direction: 'asc' | 'desc' }
export interface TablePagination { pageIndex: number; pageSize: number }
/** A language: its code (BCP 47) and texts. Missing texts show in English. */
export interface TableLocale { code: string; labels?: TableLabels }
export interface TableLabels {
  saveError?: string;
  actionsHeader?: string;
  emptyMessage?: string;
  loadingMessage?: string;
  searchPlaceholder?: string;
  previous?: string;
  next?: string;
  save?: string;
  cancel?: string;
  yes?: string;
  no?: string;
  imageFallback?: string;
  imageAlt?: (name: string) => string;
  range?: (first: number, last: number, total: number) => string;
  search?: string;
  filter?: (header: string) => string;
  filterPlaceholder?: string;
  filterMin?: string;
  filterMax?: string;
  filterFrom?: string;
  filterTo?: string;
  filterAll?: string;
  filterSelected?: (count: number) => string;
  clearFilter?: (header: string) => string;
  selectPage?: string;
  selectRow?: (id: string | number) => string;
  rowsPerPage?: string;
  selectOption?: string;
  imageView?: string;
  imageAvatar?: string;
  imageThumbnail?: string;
  imageLarge?: string;
  imageHidden?: string;
  imageOpen?: (alt: string) => string;
  imagePreview?: string;
  imagePrevious?: string;
  imageNext?: string;
  imageClose?: string;
  /** Position in the photo viewer, e.g. "3 de 12". */
  imageCounter?: (current: number, total: number) => string;
  retry?: string;
  /** Screen reader hint for arrow-key cell navigation. */
  cellNavigationHint?: (saveMode: boolean) => string;
  loadError?: string;
  columns?: string;
  resetColumns?: string;
  moveColumnUp?: (header: string) => string;
  moveColumnDown?: (header: string) => string;
  layout?: string;
  layoutTable?: string;
  layoutGallery?: string;
  gallery?: string;
  gallerySort?: string;
  galleryNoSort?: string;
  galleryAscending?: string;
  galleryDescending?: string;
  selectedCount?: (count: number) => string;
  bulkActions?: string;
  clearSelection?: string;
  exportCsv?: string;
  exportXlsx?: string;
  exportPrint?: string;
  uploadAdd?: string;
  uploadChange?: string;
  uploadRemove?: string;
  uploadCancel?: string;
  uploadDismiss?: string;
  uploadWaiting?: string;
  uploading?: (label: string) => string;
  uploadProgress?: (label: string, percent: number) => string;
  uploadPreview?: (label: string) => string;
  uploadFailed?: string;
  uploadWrongType?: string;
  uploadTooLarge?: (size: string) => string;
  printSummary?: (count: number, date: string) => string;
  totalLabel?: (count: number) => string;
  detailColumn?: string;
  expandRow?: (id: string | number) => string;
  collapseRow?: (id: string | number) => string;
  importRows?: string;
  importTitle?: string;
  importColumns?: string;
  importSkip?: string;
  importColumn?: (number: number) => string;
  importLine?: string;
  importErrors?: string;
  importYes?: string;
  importNo?: string;
  importChecking?: string;
  importSummary?: (valid: number, invalid: number) => string;
  importConfirm?: (count: number, skipped: number) => string;
  importMore?: (count: number) => string;
  importing?: string;
  importCancel?: string;
  importClose?: string;
  importEmpty?: string;
  importTooLarge?: (size: string) => string;
  importUnsupported?: string;
  importReadError?: string;
  importFailed?: string;
  importInvalidNumber?: string;
  importInvalidDate?: string;
  importInvalidOption?: string;
  importInvalidBoolean?: string;
  exportingCsv?: string;
  exportError?: string;
  resizeColumn?: (header: string) => string;
  views?: string;
  savedViews?: string;
  noSavedViews?: string;
  viewName?: string;
  saveView?: string;
  applyView?: (name: string) => string;
  deleteView?: (name: string) => string;
  copyViewLink?: string;
  viewLinkCopied?: string;
  viewLinkManual?: string;
}
export interface TableView {
  search?: string;
  filters?: Filters;
  sort?: TableSort | null;
  columnOrder?: string[];
  columnVisibility?: Record<string, boolean>;
  columnWidths?: Record<string, number>;
  layout?: TableLayout;
  imageView?: TableImageView;
}
/** The typed filters a column can ask for with `filter`. */
export type FilterKind = 'range' | 'dateRange' | 'options';
/**
 * One filter value: text, `{ min, max }` for 'range' (numbers) and 'dateRange' ('YYYY-MM-DD'),
 * or the chosen values for 'options'.
 */
export type FilterValue = string | { min?: number | string; max?: number | string }
  | Array<string | number | boolean>;
/**
 * Filters by field. Each value is a FilterValue; it is typed loosely so code written for
 * text filters (`filters.name ?? ''`) keeps compiling.
 */
export type Filters = Record<string, any>;
/** What `loadRows` receives: the table's current search, filters, sort and page. */
export interface TableRowsQuery {
  search: string;
  filters: Filters;
  sort: TableSort | null;
  pageIndex: number;
  pageSize: number;
}
export interface TableRowsResult<Row extends TableRow = TableRow> {
  rows: Row[];
  /** Rows matching the query on every page. Defaults to rows.length. */
  total?: number;
  /** Totals by field over every matching row; they fill the table's footer. */
  totals?: Record<string, unknown>;
}
/** The view parameter as a router holds it. `onChange(null)` removes it. */
export interface TableUrlView {
  value: string | null | undefined;
  onChange: (encoded: string | null) => void;
}
/** «Importar»: reads CSV or Excel, previews it and hands the valid rows to the app. */
export interface TableRowImport<Row extends TableRow = TableRow> {
  /** Accepted files. Defaults to both. */
  formats?: Array<'csv' | 'xlsx'>;
  /** Receives only valid rows, converted to each column's type. Throw to show an error. */
  onImport: (rows: Partial<Row>[], context: { fileName: string }) => void | Promise<void>;
  /** A Standard Schema for each row; in TableEdit, rowSchema is used when this is missing. */
  schema?: TableRowSchema;
  /** Largest file in bytes. Defaults to 10 MB. */
  maxSize?: number;
}
export interface TableSavedView { id: string; name: string; view: TableView; createdAt: string }
export interface TableCsvExport<Row extends TableRow = TableRow> {
  /** Without an extension; each format adds its own (.csv, .xlsx, .pdf). */
  filename?: string;
  /**
   * One button per format. Defaults to ['csv']. Excel files load their writer on demand;
   * 'print' opens the browser's print dialog, where people can also save a PDF.
   */
  formats?: Array<'csv' | 'xlsx' | 'print'>;
  /** The printed document. Title defaults to a text caption; orientation to landscape past 6 columns. */
  print?: { title?: string; orientation?: 'portrait' | 'landscape' };
  /** Excel sheet name; defaults to «Datos». */
  sheetName?: string;
  scope?: 'filtered' | 'page' | 'selected';
  onExport?: (rows: Row[], context: {
    format: 'csv' | 'xlsx' | 'print';
    scope: 'filtered' | 'page' | 'selected';
    columns: TableColumn<Row>[];
    selectedIds: Array<string | number>;
    search: string;
    filters: Filters;
    sort: TableSort | null;
    pagination: TablePagination;
    rowCount: number;
  }) => void | Blob | Row[] | { blob: Blob; filename?: string }
    | Promise<void | Blob | Row[] | { blob: Blob; filename?: string }>;
}
interface BaseProps<Row extends TableRow> {
  /** Built-in UI language; labels override individual strings. Defaults to Spanish. */
  /** 'es' (default), 'en', or a locale object such as pt and fr from /locales. */
  locale?: 'es' | 'en' | TableLocale;
  columns?: TableColumn<Row>[];
  rows?: Row[];
  actions?: TableAction<Row>[];
  bulkActions?: TableBulkAction<Row>[];
  caption?: ReactNode;
  actionsHeader?: ReactNode;
  getRowId?: (row: Row, index: number) => string | number;
  emptyMessage?: ReactNode;
  className?: string;
  sortable?: boolean;
  sort?: TableSort | null;
  onSortChange?: (sort: TableSort | null) => void;
  searchable?: boolean;
  search?: string;
  onSearchChange?: (search: string) => void;
  searchPlaceholder?: string;
  filters?: Filters;
  onFiltersChange?(filters: Filters): void;
  paginationEnabled?: boolean;
  /** Renders only visible table rows. For the gallery, use `gallery.virtualization`. */
  virtualization?: boolean | {
    /** Scroll area height in pixels. Default: 560. */
    height?: number;
    /** Estimated row height in pixels; measured rows can vary. Default: 56. */
    estimateRowHeight?: number;
    /** Extra rows rendered above and below the viewport. Default: 5. */
    overscan?: number;
  };
  pagination?: TablePagination;
  onPaginationChange?: (pagination: TablePagination) => void;
  manualSorting?: boolean;
  manualFiltering?: boolean;
  manualPagination?: boolean;
  rowCount?: number;
  /**
   * Totals by field from your API. Needed with manualPagination or remote data, where the
   * table only holds one page; they win over local totals and work without `total`.
   */
  totals?: Record<string, unknown>;
  /** First cell of the footer. Defaults to «Total · N filas» in the table's language. */
  totalLabel?: ReactNode | ((count: number) => ReactNode);
  /**
   * A detail below each row, opened with an arrow at its start. Mounted only while open,
   * so it can load its own data. Not shown in the gallery, print or exports.
   */
  renderDetail?: (row: Row, rowIndex: number) => ReactNode;
  /** Rows without a detail get no arrow. Defaults to every row. */
  canExpand?: (row: Row) => boolean;
  /** Open rows, controlled. Ids of rows that are not loaded stay open for when they return. */
  expandedRowIds?: Array<string | number>;
  defaultExpandedRowIds?: Array<string | number>;
  onExpandedChange?: (ids: Array<string | number>) => void;
  /**
   * Loads each page from your API. The table handles pagination, debounced search,
   * cancellation (via `signal`), loading and retry; `rows`, `rowCount` and `manual*` are not needed.
   */
  loadRows?: (query: TableRowsQuery, options: { signal: AbortSignal })
    => TableRowsResult<Row> | Promise<TableRowsResult<Row>>;
  /** Change it to load the current page again, e.g. after creating or deleting a row. */
  refreshKey?: unknown;
  /**
   * Arrow keys move between editable cells; in save mode Ctrl/Cmd+Enter saves the row and
   * Escape discards it. On by default in TableEdit.
   */
  cellNavigation?: boolean;
  selectable?: boolean;
  selectedRowIds?: Array<string | number>;
  onSelectionChange?: (ids: Array<string | number>, loadedRows: Row[]) => void;
  defaultImageView?: TableImageView;
  imageView?: TableImageView;
  onImageViewChange?: (view: TableImageView) => void;
  allowImageViewChange?: boolean;
  allowColumnCustomization?: boolean;
  defaultColumnOrder?: string[];
  columnOrder?: string[];
  onColumnOrderChange?: (order: string[]) => void;
  defaultColumnVisibility?: Record<string, boolean>;
  columnVisibility?: Record<string, boolean>;
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void;
  /** Optional localStorage key for the table's column order and visibility. */
  columnPreferencesKey?: string;
  resizableColumns?: boolean;
  columnWidths?: Record<string, number>;
  defaultColumnWidths?: Record<string, number>;
  onColumnWidthsChange?: (widths: Record<string, number>) => void;
  pinActions?: boolean;
  csvExport?: TableCsvExport<Row>;
  /** «auto» follows the system and .dark / .light (or [data-theme]) on an ancestor. */
  colorScheme?: 'auto' | 'light' | 'dark';
  /** Extra classes (Tailwind utilities, for example) on parts of the table. */
  classNames?: TableClassNames<Row>;
  /** Builds resized copies of photos (Cloudinary, Imgix, Next…) for every image column. */
  imageLoader?: TableImageLoader;
  rowImport?: TableRowImport<Row>;
  /** Controlled view. Each field feeds the matching piece unless that piece has its own controlled prop. */
  view?: TableView;
  /** Initial view for uncontrolled state. */
  defaultView?: TableView;
  /** Receives the whole view after any change: from the viewer, a saved view or a shared link. */
  onViewChange?: (view: TableView) => void;
  /** localStorage key for named views. Shows the Views menu. */
  viewsKey?: string;
  /** Adds "copy link" and applies a view link when the table mounts. */
  shareableViews?: boolean | { param?: string };
  /**
   * Keeps the view in the URL. `true` writes with history.replaceState; with a router, pass
   * `{ value, onChange }` so the router owns the URL.
   */
  syncViewToUrl?: boolean | TableUrlView;
  loading?: boolean;
  error?: ReactNode;
  /** Shows «Reintentar» next to `error`. */
  onRetry?: () => void;
  /** New data is on its way: the table stays visible and is marked busy. */
  refreshing?: boolean;
  loadingMessage?: ReactNode;
  previousLabel?: string;
  nextLabel?: string;
  labels?: TableLabels;
  getColumns?: TableColumn<Row>[];
  getRows?: Row[];
  onCaption?: ReactNode;
}
export interface TableProps<Row extends TableRow = TableRow> extends BaseProps<Row> {
  /** The gallery is available when an image column exists. */
  defaultLayout?: TableLayout;
  layout?: TableLayout;
  onLayoutChange?: (layout: TableLayout) => void;
  allowLayoutChange?: boolean;
  /** Optional localStorage key for the preferred table/gallery layout. */
  layoutPreferencesKey?: string;
  gallery?: TableGalleryOptions<Row>;
  /** Legacy alias of actions. */
  getButtons?: TableAction<Row>[];
}
/** Any [Standard Schema](https://standardschema.dev): Zod ≥ 3.24, Valibot ≥ 1.0, ArkType ≥ 2. */
export interface TableRowSchema {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) => TableRowSchemaResult | Promise<TableRowSchemaResult>;
  };
}
export interface TableRowSchemaResult {
  readonly value?: unknown;
  readonly issues?: ReadonlyArray<{
    readonly message: string;
    readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
  }>;
}
export interface TableEditProps<Row extends TableRow = TableRow> extends BaseProps<Row> {
  /**
   * Validates the whole draft row in save mode. Messages show on fields already edited and on every
   * field after Save; onSave receives the draft with the schema's converted values.
   */
  rowSchema?: TableRowSchema;
  editMode?: 'immediate' | 'save';
  onSave?: (draft: Row, originalRow: Row) => void | Promise<void>;
  onCancel?: (originalRow: Row) => void;
  saveLabel?: string;
  cancelLabel?: string;
  /** Legacy edit actions receive (event, row). Prefer actions, which receive (row, event). */
  getButtons?: LegacyEditAction<Row>[];
}
export declare function Table<Row extends TableRow = TableRow>(props: TableProps<Row>): ReactNode;
export declare function TableEdit<Row extends TableRow = TableRow>(props: TableEditProps<Row>): ReactNode;
/** New search parameters with the view set, or removed when empty; other parameters stay. */
export declare function withView(params: URLSearchParams | string | Record<string, string>,
  encoded: string | null | undefined, param?: string): URLSearchParams;
/** Reads CSV text into rows of strings; detects comma, semicolon or tab. */
export declare function parseCsv(text: string, options?: { delimiter?: string }): string[][];
export declare function toCsv<Row extends TableRow>(rows: Row[], columns: TableColumn<Row>[]): string;
export declare function encodeView(view: TableView): string;
export declare function decodeView(text: string | null | undefined): TableView | null;
