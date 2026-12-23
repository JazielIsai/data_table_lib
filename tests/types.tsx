import { Table, TableEdit, toCsv, encodeView, decodeView, type TableColumn, type TableSort, type TableView } from '@isai_dev/data_table_lib';

interface Person { id: number; name: string; role: string; photo?: { src: string; alt: string } }
const people: Person[] = [{ id: 1, name: 'Ana', role: 'admin',
  photo: { src: '/ana.jpg', alt: 'Ana' } }];
const columns: TableColumn<Person>[] = [
  { field: 'photo', headerName: 'Photo', type: 'image', imageFit: 'cover',
    previewable: true, imageAlt: (_value, row) => `Photo of ${row.name}`,
    onImageClick: (_value, row) => { row.name; } },
  { field: 'name', headerName: 'Name', sortable: true, filterable: true, hideable: false,
    pinned: 'left', width: 180,
    type: 'text', validate: (value) => value ? null : 'Required' },
  { field: 'role', headerName: 'Role', type: 'select',
    options: [{ value: 'admin', label: 'Administrator' }] },
  { field: 'active', headerName: 'Active', type: 'switch',
    onValueChange: (value, row) => { Boolean(value); row.id; } },
  { field: 'tags', headerName: 'Permissions', type: 'checkbox-group',
    options: [{ value: 1, label: 'Read' }, { value: 2, label: 'Write' }] },
  { field: 'notes', headerName: 'Notes', type: 'textarea', rows: 4, maxLength: 200 },
  { field: 'email', headerName: 'Email', type: 'email', editable: false },
  { field: 'priority', headerName: 'Priority', type: 'range', min: 0, max: 10, step: 1 }
];
const sort: TableSort = { field: 'name', direction: 'asc' };

export const examples = <>
  <Table columns={columns} refreshKey={1}
    loadRows={async ({ search, filters, sort, pageIndex, pageSize }, { signal }) => {
      void signal; void filters; void sort;
      return { rows: people.filter((row) => row.name.includes(search)).slice(pageIndex, pageSize),
        total: people.length };
    }} />
  <Table columns={columns} rows={people} locale="en"
    labels={{ range: (first, last, total) => `${first}-${last} / ${total}`,
      imageAlt: (name) => `Photo of ${name}`,
      imageCounter: (current, total) => `${current}/${total}` }}
    sortable searchable paginationEnabled
    resizableColumns defaultColumnWidths={{ name: 180 }}
    pinActions
    csvExport={{ filename: 'people.csv', scope: 'filtered',
      onExport: (rows, context) => new Blob([toCsv(rows, context.columns)]) }}
    sort={sort} onSortChange={(next) => { next?.direction; }}
    defaultImageView="avatar" allowImageViewChange
    defaultLayout="gallery" allowLayoutChange
    gallery={{ imageField: 'photo', titleField: 'name', descriptionField: 'role',
      aspectRatio: 'square', cardSize: 'compact',
      renderDetails: (row) => row.role,
      virtualization: { height: 600, estimateRowHeight: 300, overscan: 1 } }}
    layoutPreferencesKey="people-layout"
    onLayoutChange={(layout) => { const view: 'table' | 'gallery' = layout; void view; }}
    allowColumnCustomization columnPreferencesKey="people-table"
    defaultColumnOrder={['name', 'photo', 'role']}
    defaultColumnVisibility={{ role: false }}
    onColumnOrderChange={(order) => { order.map(String); }}
    onColumnVisibilityChange={(visibility) => { visibility.role; }}
    onImageViewChange={(view) => { const presentation: 'avatar' | 'thumbnail' | 'large' | 'hidden' = view; void presentation; }}
    actions={[{ label: 'View', iconName: 'view', iconOnly: true, variant: 'primary',
      onClick: (row) => { row.name; } }]}
    selectable onSelectionChange={(ids, loaded) => {
      ids.map(String);
      loaded[0]?.name;
    }} bulkActions={[{ label: 'Process', onClick: (loaded, ids) => {
      loaded[0]?.name;
      ids.map(String);
    } }]} />
  <TableEdit columns={columns} rows={people} locale="en" editMode="save"
    onSave={async (draft, original) => { draft.name; original.id; }} />
</>;

const sharedView: TableView = { search: 'Ana', sort, layout: 'gallery', imageView: 'large' };
const encodedView: string = encodeView(sharedView);
const decodedView: TableView | null = decodeView(encodedView);
decodedView?.columnWidths;
export const viewExamples = <>
  <Table columns={columns} rows={people} view={sharedView}
    onViewChange={(next: TableView) => { next.search; }} viewsKey="people-views"
    shareableViews={{ param: 'v' }} syncViewToUrl />
  <TableEdit columns={columns} rows={people} defaultView={{ search: 'Ana' }} shareableViews cellNavigation={false}
    labels={{ cellNavigationHint: (saveMode) => (saveMode ? "Keys and save" : "Keys") }} />
</>;

import { useQueryRows } from '@isai_dev/data_table_lib/query';
import { useSwrRows } from '@isai_dev/data_table_lib/swr';

type Product = { id: number; name: string; price: number };
const fetchProducts = async (query: import('@isai_dev/data_table_lib').TableRowsQuery,
  { signal }: { signal: AbortSignal }) => {
  void signal;
  return { rows: [] as Product[], total: query.pageSize };
};
export function QueryProducts() {
  const table = useQueryRows<Product>({ queryKey: ['products'], queryFn: fetchProducts, pageSize: 20,
    queryOptions: { staleTime: 1000 } });
  const first: Product | undefined = table.rows[0];
  void first;
  return <Table<Product> columns={[{ field: 'name' }]} {...table} searchable />;
}
export function SwrProducts() {
  const table = useSwrRows<Product>({ key: 'products', fetcher: fetchProducts });
  return <TableEdit<Product> columns={[{ field: 'name', type: 'text' }]} {...table} />;
}
// @ts-expect-error queryFn is required
useQueryRows({ queryKey: ['x'] });

import { z } from 'zod';
import * as v from 'valibot';
const zodRow = z.object({ name: z.string().min(2), price: z.coerce.number() });
const valibotRow = v.object({ name: v.pipe(v.string(), v.minLength(2)) });
export const ZodEdit = () => <TableEdit<Product> columns={[{ field: 'name', type: 'text' }]} rows={[]}
  editMode="save" rowSchema={zodRow} onSave={(draft) => { void draft.price; }} />;
export const ValibotEdit = () => <TableEdit<Product> columns={[{ field: 'name', type: 'text' }]} rows={[]}
  editMode="save" rowSchema={valibotRow} />;
// @ts-expect-error a plain function is not a schema
export const NotSchema = () => <TableEdit rows={[]} rowSchema={(row: unknown) => row} />;

import { withView } from '@isai_dev/data_table_lib';
export function RouterView({ params, setParams }: { params: URLSearchParams;
  setParams: (update: (prev: URLSearchParams) => URLSearchParams) => void }) {
  return <Table columns={[{ field: 'name' }]} rows={[]}
    syncViewToUrl={{ value: params.get('view'), onChange: (view) => setParams((prev) => withView(prev, view)) }} />;
}
// @ts-expect-error onChange is required
export const MissingChange = () => <Table rows={[]} syncViewToUrl={{ value: null }} />;

import { toXlsx } from '@isai_dev/data_table_lib/xlsx';
export const ExcelTable = () => <Table columns={[{ field: 'name' }]} rows={[]}
  csvExport={{ formats: ['csv', 'xlsx'], sheetName: 'Ventas', onExport: (rows, context) => {
    const format: 'csv' | 'xlsx' | 'print' = context.format;
    return format === 'xlsx' ? toXlsx(rows, context.columns) : undefined;
  } }} />;
// @ts-expect-error only csv, xlsx and print
export const BadFormat = () => <Table rows={[]} csvExport={{ formats: ['pdf'] }} />;

import { parseCsv } from '@isai_dev/data_table_lib';
import { fromXlsx } from '@isai_dev/data_table_lib/xlsx';
export const Importing = () => <TableEdit<Product> columns={[{ field: 'name', type: 'text' }]} rows={[]}
  rowImport={{ formats: ['csv'], maxSize: 1024, onImport: async (rows, { fileName }) => {
    const first: Partial<Product> | undefined = rows[0];
    void first; void fileName;
  } }} />;
export const parsed: string[][] = parseCsv('a;b');
export const read: Promise<Array<Array<string | number | boolean | Date | null>>> = fromXlsx(new Blob());
// @ts-expect-error onImport is required
export const NoImport = () => <Table rows={[]} rowImport={{ formats: ['csv'] }} />;

export const Printing = () => <Table<Product> columns={[{ field: 'name' }]} rows={[]}
  csvExport={{ formats: ['csv', 'print'], print: { title: 'Productos', orientation: 'landscape' },
    onExport: async (rows, { format }) => format === 'print' ? rows : undefined }} />;
// @ts-expect-error unknown orientation
export const BadPrint = () => <Table rows={[]} csvExport={{ print: { orientation: 'sideways' } }} />;

import { cloudinaryLoader, imgixLoader, nextImageLoader, urlLoader } from '@isai_dev/data_table_lib/images';
import type { TableImageLoader } from '@isai_dev/data_table_lib';
const ownLoader: TableImageLoader = ({ src, width, quality }) => `${src}?w=${width}&q=${quality ?? 75}`;
export const Loaders = () => <>
  <Table rows={[]} imageLoader={cloudinaryLoader({ cloudName: 'demo' })}
    columns={[{ field: 'a', type: 'image', imageLoader: null }, { field: 'b', type: 'image', imageLoader: ownLoader }]} />
  <Table rows={[]} imageLoader={imgixLoader({ domain: 'x.imgix.net', params: { sat: -20 } })} />
  <Table rows={[]} imageLoader={nextImageLoader({ quality: 80 })} />
  <Table rows={[]} imageLoader={urlLoader('https://x.com/{width}/{src}')} />
</>;
// @ts-expect-error cloudName is required
export const NoCloud = cloudinaryLoader({});

import { cloudinaryUpload, xhrUpload } from '@isai_dev/data_table_lib/images';
export const Uploading = () => <TableEdit<Product> rows={[]} columns={[
  { field: 'name', type: 'image', removable: true, maxSize: 1024, accept: 'image/png',
    upload: async (file, { row, onProgress, signal }) => {
      onProgress(0.5);
      void row.name; void signal.aborted; void file.size;
      return { src: 'x.png', width: 1, height: 1 };
    } },
  { field: 'name', type: 'image', upload: cloudinaryUpload({ cloudName: 'demo', uploadPreset: 'p' }) },
  { field: 'name', type: 'image', upload: xhrUpload({ url: '/api', parse: (response) => String(response) }) }
]} />;
// @ts-expect-error upload must resolve to a value
export const BadUpload = () => <TableEdit rows={[]} columns={[{ field: 'a', type: 'image', upload: () => 1 }]} />;

export const Themed = () => <Table<Product> rows={[]} columns={[{ field: 'name' }]} colorScheme="dark"
  classNames={{ root: 'rounded-xl', toolbar: 'gap-2', table: 'text-sm', pagination: 'border-t',
    headerCell: (column) => column.field === 'name' ? 'w-1/2' : '',
    row: (row, index) => index % 2 ? 'bg-muted/50' : undefined,
    cell: (row, column) => `${column.field}-${row.name}` }} />;
// @ts-expect-error unknown scheme
export const BadScheme = () => <Table rows={[]} colorScheme="sepia" />;

import { pt, fr } from '@isai_dev/data_table_lib/locales';
import type { TableLocale } from '@isai_dev/data_table_lib';
const italian: TableLocale = { code: 'it', labels: { save: 'Salva', selectRow: (id) => `Seleziona ${id}` } };
export const Languages = () => <>
  <Table rows={[]} locale={pt} /><Table rows={[]} locale={fr} /><Table rows={[]} locale={italian} />
</>;
export const complete: string = pt.labels.saveError;
// @ts-expect-error a locale needs a code
export const NoCode = () => <Table rows={[]} locale={{ labels: {} }} />;
// @ts-expect-error Portuguese is an object from /locales
export const PtName = () => <Table rows={[]} locale="pt" />;

import type { FilterValue, Filters, TableRowsQuery } from '@isai_dev/data_table_lib';
// Today's filter code keeps compiling.
const legacyFilter = (value: unknown, filter: string) => String(value).includes(filter);
const legacyChange = (filters: Record<string, string>) => filters;
const legacyQuery = (query: TableRowsQuery) => new URLSearchParams({ name: query.filters.name ?? '' });
export const LegacyFilters = () => <Table rows={[]} filters={{ a: 'x' }} onFiltersChange={legacyChange}
  columns={[{ field: 'a', filterable: true, filterFn: legacyFilter }]}
  loadRows={async (query) => { legacyQuery(query); return { rows: [] }; }} />;
// Typed filters.
const typed: Filters = { amount: { min: 1 }, date: { max: '2026-12-31' }, status: ['Pagado', true] };
const one: FilterValue = { min: 1, max: 5 };
export const TypedFilters = () => <Table rows={[]} filters={{ ...typed, x: one }}
  columns={[{ field: 'amount', filter: 'range' }, { field: 'date', filter: 'dateRange' },
    { field: 'status', filter: 'options', filterFn: (_value, filter) => Array.isArray(filter) }]} />;
// @ts-expect-error unknown filter kind
export const BadFilter = () => <Table rows={[]} columns={[{ field: 'a', filter: 'between' }]} />;
