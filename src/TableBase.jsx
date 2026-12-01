import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { filterRows, paginateRows, sortRows } from './rowModel.js';
import { ActionIcon, isActionIconName } from './ActionIcon.jsx';
import { ImageCell, imageDetails } from './ImageCell.jsx';
import { ImagePreview } from './ImagePreview.jsx';
import { ColumnControls } from './ColumnControls.jsx';
import { GalleryView } from './GalleryView.jsx';
import { loadColumnPreferences, normalizeColumnOrder, saveColumnPreferences } from './columnState.js';
import { loadLayoutPreference, saveLayoutPreference } from './layoutState.js';
import { downloadBlob, downloadCsv, toCsv } from './csv.js';
import { encodeView, loadSavedViews, normalizeView, readViewParam, saveSavedViews,
  upsertSavedView, viewsEqual, withViewParam } from './viewState.js';
import { ViewMenu } from './ViewMenu.jsx';
import { localeLabels } from './locales.js';

const defaultId = (row, index) => row?.id ?? index;
const initialPage = { pageIndex: 0, pageSize: 10 };

function SelectionHeader({ checked, mixed, onChange, label }) {
  return <input type="checkbox" checked={checked} aria-checked={mixed ? 'mixed' : checked}
    aria-label={label} onChange={onChange}
    ref={(node) => { if (node) node.indeterminate = mixed; }} />;
}

function ActionButton({ action, onClick, disabled }) {
  const icon = action.icon ?? (isActionIconName(action.iconName)
    ? <ActionIcon name={action.iconName} /> : null);
  const accessibleName = action.ariaLabel ?? (typeof action.label === 'string' ? action.label : undefined);
  const iconOnly = Boolean(icon && accessibleName && (action.iconOnly || action.label == null));
  const variant = ['primary', 'danger'].includes(action.variant) ? action.variant : 'default';

  return <button type="button"
    className={`dt-button dt-action-button dt-action-${variant} ${iconOnly ? 'dt-icon-only' : ''} ${action.className ?? ''}`.trim()}
    style={action.style} disabled={disabled || action.disabled}
    aria-label={accessibleName} title={iconOnly ? accessibleName : undefined}
    onClick={onClick}>
    {icon && action.iconPosition !== 'end' && <span className="dt-action-symbol">{icon}</span>}
    {action.label != null && <span className={iconOnly ? 'dt-visually-hidden' : 'dt-action-label'}>{action.label}</span>}
    {icon && action.iconPosition === 'end' && <span className="dt-action-symbol">{icon}</span>}
  </button>;
}

function cellContent({ row, column, rowIndex, rowId, imageView, imageOpenLabel, onImageOpen,
  editable, saveMode, onEdit, error, errorId, disabled, fileVersion, selectOptionLabel, words }) {
  const value = row?.[column.field];
  const label = column.headerName || column.field;
  const canEdit = editable && column.editable !== false;
  const interactive = canEdit && (saveMode || column.onChange || column.onValueChange);
  if (typeof column.renderCell === 'function') return column.renderCell(value, row, rowIndex);
  if (column.type === 'image') return <ImageCell value={value} row={row} column={column}
    view={imageView} openLabel={imageOpenLabel} labels={words}
    onOpen={column.previewable || column.onImageClick ? () => onImageOpen(value, row, column) : undefined} />;

  if (column.type === 'button') {
    return <ActionButton action={column} disabled={disabled || !column.onClick}
      onClick={(event) => column.onClick?.(event, row)} />;
  }

  if (column.type === 'checkbox' || column.type === 'switch') {
    const checked = Boolean(value);
    return <label className={`dt-boolean dt-boolean-${column.type}`}>
      <input type="checkbox" name={column.field} checked={checked}
        role={column.type === 'switch' ? 'switch' : undefined}
        aria-label={label} aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={!interactive || disabled}
        onChange={(event) => onEdit(event, row, column)} />
      <span aria-hidden="true">{column.type === 'switch' ? '' : checked ? words.yes : words.no}</span>
    </label>;
  }

  if (column.type === 'radio' || column.type === 'checkbox-group') {
    const selected = column.type === 'checkbox-group' && Array.isArray(value) ? value : [];
    return <fieldset className="dt-choice-group" disabled={!interactive || disabled}
      aria-invalid={Boolean(error) || undefined} aria-describedby={error ? errorId : undefined}>
      <legend className="dt-visually-hidden">{label}</legend>
      {(column.options ?? []).map((option) => {
        const checked = column.type === 'radio'
          ? String(value ?? '') === String(option.value)
          : selected.some((item) => String(item) === String(option.value));
        return <label key={String(option.value)} className="dt-choice">
          <input type={column.type === 'radio' ? 'radio' : 'checkbox'}
            name={`${column.field}-${rowId}`} value={option.value} checked={checked}
            disabled={!interactive || disabled}
            onChange={(event) => onEdit(event, row, column)} />
          <span>{option.label}</span>
        </label>;
      })}
    </fieldset>;
  }

  if (!canEdit) {
    if (column.type === 'select') {
      return column.options?.find((option) => String(option.value) === String(value))?.label
        ?? value ?? null;
    }
    if (column.type === 'password') return value ? '••••••••' : null;
    return value ?? null;
  }

  const common = {
    name: column.field,
    'aria-label': label,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
    disabled,
    onChange: (event) => onEdit(event, row, column)
  };

  if (column.type === 'select') {
    return <select {...common} className="dt-control" value={value ?? ''}
      disabled={disabled || !interactive}>
      {value == null && <option value="" disabled>{column.placeholder ?? selectOptionLabel}</option>}
      {(column.options ?? []).map((option) =>
        <option key={String(option.value)} value={option.value}>{option.label}</option>)}
    </select>;
  }
  if (column.type === 'textarea') {
    return <textarea {...common} className="dt-control dt-textarea" rows={column.rows ?? 3}
      maxLength={column.maxLength} placeholder={column.placeholder}
      value={value ?? ''} readOnly={!interactive} />;
  }
  if (['text', 'search', 'email', 'tel', 'url', 'password', 'date', 'time',
    'datetime-local', 'number', 'range', 'color', 'file'].includes(column.type)) {
    if (column.type === 'file') {
      return <input {...common} key={fileVersion} className="dt-control" type="file"
        accept={column.accept} multiple={column.multiple} disabled={disabled || !interactive} />;
    }
    return <input {...common} className="dt-control" type={column.type}
      value={value ?? (column.type === 'color' ? '#000000' : '')}
      min={column.min} max={column.max} step={column.step}
      maxLength={column.maxLength} placeholder={column.placeholder}
      readOnly={!interactive} disabled={disabled || !interactive && ['range', 'color'].includes(column.type)} />;
  }
  return value ?? null;
}

export function DataTable({
  columns = [], rows = [], actions = [], bulkActions = [], caption, editable = false,
  legacyEditActions = false, getRowId = defaultId,
  actionsHeader: customActionsHeader, emptyMessage: customEmptyMessage, className = '',
  sortable = false, sort: controlledSort, onSortChange,
  searchable = false, search: controlledSearch, onSearchChange,
  searchPlaceholder: customSearchPlaceholder, filters: controlledFilters, onFiltersChange,
  paginationEnabled = false, pagination: controlledPagination, onPaginationChange,
  virtualization = false,
  manualSorting = false, manualFiltering = false, manualPagination = false, rowCount,
  selectable = false, selectedRowIds: controlledSelected, onSelectionChange,
  defaultImageView = 'thumbnail', imageView: controlledImageView,
  onImageViewChange, allowImageViewChange = false,
  allowColumnCustomization = false, columnOrder: controlledColumnOrder,
  defaultColumnOrder, onColumnOrderChange,
  columnVisibility: controlledColumnVisibility, defaultColumnVisibility,
  onColumnVisibilityChange, columnPreferencesKey,
  resizableColumns = false, columnWidths: controlledColumnWidths,
  defaultColumnWidths, onColumnWidthsChange,
  pinActions = false,
  csvExport,
  defaultLayout = 'table', layout: controlledLayout, onLayoutChange,
  allowLayoutChange = false, layoutPreferencesKey, gallery = {},
  view: controlledView, defaultView, onViewChange, viewsKey,
  shareableViews = false, syncViewToUrl = false,
  loading = false, error, loadingMessage: customLoadingMessage,
  editMode = 'immediate', onSave, onCancel,
  previousLabel: customPreviousLabel, nextLabel: customNextLabel,
  saveLabel: customSaveLabel, cancelLabel: customCancelLabel,
  locale = 'es', labels = {}
}) {
  const activeLocale = locale === 'en' ? 'en' : 'es';
  const words = { ...localeLabels[activeLocale], ...labels };
  const actionsHeader = customActionsHeader ?? words.actionsHeader;
  const emptyMessage = customEmptyMessage ?? words.emptyMessage;
  const loadingMessage = customLoadingMessage ?? words.loadingMessage;
  const searchPlaceholder = customSearchPlaceholder ?? words.searchPlaceholder;
  const previousLabel = customPreviousLabel ?? words.previous;
  const nextLabel = customNextLabel ?? words.next;
  const saveLabel = customSaveLabel ?? words.save;
  const cancelLabel = customCancelLabel ?? words.cancel;
  const linksEnabled = Boolean(shareableViews) || Boolean(syncViewToUrl);
  const viewParam = (typeof shareableViews === 'object' && shareableViews?.param) || 'view';
  const viewOptions = { sortable,
    galleryAvailable: !editable && columns.some((column) => column.type === 'image' && !column.hidden) };
  const columnDefaults = {
    order: defaultColumnOrder ?? columns.map((column) => column.field),
    visibility: defaultColumnVisibility ?? {},
    widths: defaultColumnWidths ?? {}
  };
  // What a view looks like before anyone changes it; links store only the differences.
  const baseView = { search: '', filters: {}, sort: null,
    columnOrder: normalizeColumnOrder(columnDefaults.order, columns),
    columnVisibility: columnDefaults.visibility, columnWidths: columnDefaults.widths,
    layout: defaultLayout, imageView: defaultImageView };
  const [initialView] = useState(() => {
    const fromUrl = linksEnabled ? readViewParam(viewParam) : null;
    const source = fromUrl ? { ...baseView, ...fromUrl } : defaultView;
    return source ? { view: normalizeView(source, columns, viewOptions), fromUrl: Boolean(fromUrl),
      carried: new Set(Object.keys(fromUrl ?? defaultView)) } : null;
  });
  const seed = initialView?.view ?? {};
  const [localSort, setLocalSort] = useState(seed.sort ?? null);
  const [localSearch, setLocalSearch] = useState(seed.search ?? '');
  const [localFilters, setLocalFilters] = useState(seed.filters ?? {});
  const [localPagination, setLocalPagination] = useState(initialPage);
  const [localSelected, setLocalSelected] = useState([]);
  const [localImageView, setLocalImageView] = useState(seed.imageView ?? defaultImageView);
  const [storedLayout, setStoredLayout] = useState(() => seed.layout
    ? { key: layoutPreferencesKey, layout: seed.layout }
    : loadLayoutPreference(layoutPreferencesKey, defaultLayout));
  const localLayout = storedLayout.key === layoutPreferencesKey
    ? storedLayout.layout : loadLayoutPreference(layoutPreferencesKey, defaultLayout).layout;
  const [storedColumns, setStoredColumns] = useState(() => {
    const saved = loadColumnPreferences(columnPreferencesKey, columnDefaults);
    return { ...saved,
      order: seed.columnOrder ?? saved.order,
      visibility: seed.columnVisibility ?? saved.visibility,
      widths: seed.columnWidths ?? saved.widths };
  });
  const localColumns = storedColumns.key === columnPreferencesKey
    ? storedColumns : loadColumnPreferences(columnPreferencesKey, columnDefaults);
  const [imagePreview, setImagePreview] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [validation, setValidation] = useState({});
  const [saving, setSaving] = useState({});
  const [saveErrors, setSaveErrors] = useState({});
  const [fileVersions, setFileVersions] = useState({});
  const [dragWidths, setDragWidths] = useState({});
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [storedViews, setStoredViews] = useState(() => ({ key: viewsKey, views: loadSavedViews(viewsKey) }));
  const savedViews = storedViews.key === viewsKey ? storedViews.views : loadSavedViews(viewsKey);
  const resizeCleanup = useRef(null);
  const scrollRef = useRef(null);
  const viewBatch = useRef(null);
  const initialViewAnnounced = useRef(false);
  const latestApplyView = useRef(null);
  const errorPrefix = useId().replace(/:/g, '');

  useEffect(() => {
    if (storedColumns.key !== columnPreferencesKey) setStoredColumns(localColumns);
  }, [columnPreferencesKey, storedColumns.key]);
  useEffect(() => {
    if (storedLayout.key !== layoutPreferencesKey) {
      setStoredLayout(loadLayoutPreference(layoutPreferencesKey, defaultLayout));
    }
  }, [layoutPreferencesKey, storedLayout.key]);
  useEffect(() => () => resizeCleanup.current?.(), []);

  const fromView = (key, local) => controlledView?.[key] !== undefined ? controlledView[key] : local;
  const sort = controlledSort !== undefined ? controlledSort : fromView('sort', localSort);
  const search = controlledSearch !== undefined ? controlledSearch : fromView('search', localSearch);
  const filters = controlledFilters !== undefined ? controlledFilters : fromView('filters', localFilters);
  const pagination = controlledPagination ?? localPagination;
  const selected = controlledSelected !== undefined ? controlledSelected : localSelected;
  const imageView = controlledImageView ?? fromView('imageView', localImageView);
  const requestedLayout = controlledLayout ?? fromView('layout', localLayout);
  const columnOrder = normalizeColumnOrder(controlledColumnOrder
    ?? fromView('columnOrder', localColumns.order), columns);
  const columnVisibility = controlledColumnVisibility
    ?? fromView('columnVisibility', localColumns.visibility);
  const columnWidths = controlledColumnWidths
    ?? fromView('columnWidths', localColumns.widths) ?? {};
  const columnByField = new Map(columns.map((column) => [column.field, column]));
  const preferredColumns = columnOrder.map((field) => columnByField.get(field));
  const orderedColumns = [
    ...preferredColumns.filter((column) => column.pinned === 'left'),
    ...preferredColumns.filter((column) => column.pinned !== 'left' && column.pinned !== 'right'),
    ...preferredColumns.filter((column) => column.pinned === 'right')
  ];
  const customizableColumns = orderedColumns.filter((column) => !column.hidden);
  const preferenceVisibleFields = customizableColumns.filter((column) =>
    columnVisibility[column.field] !== false).map((column) => column.field);
  const saveMode = editable && editMode === 'save';
  const hasImageColumns = columns.some((column) => column.type === 'image' && !column.hidden);
  const visibleColumns = orderedColumns.filter((column) => !column.hidden
    && columnVisibility[column.field] !== false
    && !(column.type === 'image' && imageView === 'hidden'));
  const galleryImageColumn = columns.find((column) => column.type === 'image'
    && column.field === gallery.imageField)
    ?? columns.find((column) => column.type === 'image' && !column.hidden);
  const layout = !editable && galleryImageColumn && requestedLayout === 'gallery'
    ? 'gallery' : 'table';
  const galleryTitleField = gallery.titleField
    ?? visibleColumns.find((column) => column.type !== 'image')?.field;
  const galleryDescriptionField = gallery.descriptionField;
  const gallerySortColumns = columns.filter((column) => !column.hidden
    && column.type !== 'image' && (sortable || column.sortable) && column.sortable !== false);
  const galleryFilterColumns = columns.filter((column) => !column.hidden
    && column.type !== 'image' && column.filterable);
  const actionItems = Array.isArray(actions) ? actions : [];
  const bulkActionItems = Array.isArray(bulkActions) ? bulkActions : [];
  const hasActions = actionItems.length > 0 || saveMode;
  const fixedLayout = resizableColumns || pinActions
    || visibleColumns.some((column) => column.pinned === 'left' || column.pinned === 'right');
  const pinStyle = (column) => {
    if (column.pinned === 'left') {
      const previous = visibleColumns.slice(0, visibleColumns.indexOf(column));
      return { left: (selectable ? 42 : 0) + previous.reduce((sum, item) => sum + (widthFor(item) ?? 160), 0) };
    }
    if (column.pinned === 'right') {
      const following = visibleColumns.slice(visibleColumns.indexOf(column) + 1);
      return { right: (pinActions && hasActions ? 160 : 0)
        + following.reduce((sum, item) => sum + (widthFor(item) ?? 160), 0) };
    }
    return undefined;
  };
  const pinClass = (column) => column.pinned === 'left' ? 'dt-pinned-left'
    : column.pinned === 'right' ? 'dt-pinned-right' : undefined;
  const showSearch = searchable || controlledSearch !== undefined;
  const showImageViewControl = allowImageViewChange && hasImageColumns;
  const showColumnControl = allowColumnCustomization && customizableColumns.length > 0;
  const showLayoutControl = !editable && Boolean(galleryImageColumn) && allowLayoutChange;
  const orderReadOnly = controlledColumnOrder !== undefined && !onColumnOrderChange;
  const visibilityReadOnly = controlledColumnVisibility !== undefined && !onColumnVisibilityChange;
  const widthsReadOnly = controlledColumnWidths !== undefined && !onColumnWidthsChange;
  const showPagination = paginationEnabled || controlledPagination !== undefined;
  const showExport = Boolean(csvExport);
  const showViewMenu = Boolean(viewsKey) || linksEnabled;
  const colSpan = visibleColumns.length + (selectable ? 1 : 0) + (hasActions ? 1 : 0);

  const processedRows = useMemo(() => {
    const searchColumns = columns.map((column) => ({ ...column,
      hidden: column.hidden || columnVisibility[column.field] === false
        || (column.type === 'image' && imageView === 'hidden') }));
    const filtered = manualFiltering ? rows : filterRows(rows, searchColumns, search, filters);
    return manualSorting ? filtered : sortRows(filtered, sort, columns, activeLocale);
  }, [rows, columns, columnVisibility, imageView, search, filters, sort,
    manualFiltering, manualSorting]);
  const total = manualPagination ? (rowCount ?? rows.length) : processedRows.length;
  const pageSize = Math.max(1, Number(pagination.pageSize) || 10);
  const maxPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  const pageIndex = Math.max(0, Math.min(Number(pagination.pageIndex) || 0, maxPage));
  const pageRows = showPagination && !manualPagination
    ? paginateRows(processedRows, pageIndex, pageSize) : processedRows;
  const virtualOptions = typeof virtualization === 'object' && virtualization !== null
    ? virtualization : {};
  const virtualEnabled = Boolean(virtualization) && layout === 'table';
  const virtualHeight = Number.isFinite(virtualOptions.height) && virtualOptions.height > 0
    ? virtualOptions.height : 560;
  const estimatedRowHeight = Number.isFinite(virtualOptions.estimateRowHeight)
    && virtualOptions.estimateRowHeight > 0 ? virtualOptions.estimateRowHeight : 56;
  const overscan = Number.isInteger(virtualOptions.overscan) && virtualOptions.overscan >= 0
    ? virtualOptions.overscan : 5;
  const rowVirtualizer = useVirtualizer({
    count: virtualEnabled ? pageRows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimatedRowHeight,
    getItemKey: (index) => String(getRowId(pageRows[index], index)),
    overscan,
    initialRect: { width: 0, height: virtualHeight },
    useFlushSync: false
  });
  const virtualItems = virtualEnabled ? rowVirtualizer.getVirtualItems() : [];
  const renderedRows = virtualEnabled
    ? virtualItems.map((item) => ({ row: pageRows[item.index], index: item.index, item }))
    : pageRows.map((row, index) => ({ row, index, item: null }));
  const topSpacer = virtualItems[0]?.start ?? 0;
  const bottomSpacer = virtualItems.length
    ? Math.max(0, rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end) : 0;
  const filtersKey = JSON.stringify(filters ?? {});
  useEffect(() => {
    if (virtualEnabled) rowVirtualizer.scrollToOffset(0);
  }, [virtualEnabled, search, filtersKey, sort?.field, sort?.direction, pageIndex, pageSize]);
  const previewColumn = imagePreview && columnByField.get(imagePreview.field);
  const previewEntries = previewColumn ? pageRows.map((row, index) => ({
    ...imageDetails(row?.[previewColumn.field], row, previewColumn, words),
    rowId: getRowId(row, index)
  })).filter((entry) => entry.source) : [];
  const previewIndex = previewEntries.findIndex((entry) =>
    String(entry.rowId) === String(imagePreview?.rowId));
  const previewEntry = previewEntries[previewIndex] ?? null;
  const selectedSet = new Set(selected.map(String));
  const pageIds = pageRows.map((row, index) => getRowId(row, index));
  const selectedPageCount = pageIds.filter((id) => selectedSet.has(String(id))).length;

  const currentView = { search: search ?? '', filters: filters ?? {}, sort: sort ?? null,
    columnOrder, columnVisibility, columnWidths, layout, imageView };
  const emitView = (patch) => {
    if (viewBatch.current) Object.assign(viewBatch.current, patch);
    else onViewChange?.({ ...currentView, ...patch });
  };
  const changePage = (next) => {
    const value = { pageIndex: Math.max(0, next.pageIndex), pageSize: next.pageSize };
    if (controlledPagination === undefined) setLocalPagination(value);
    onPaginationChange?.(value);
  };
  const resetPage = () => {
    if (showPagination && pageIndex !== 0) changePage({ pageIndex: 0, pageSize });
  };
  const applySort = (next) => {
    if (controlledSort === undefined) setLocalSort(next);
    onSortChange?.(next);
    resetPage();
    emitView({ sort: next });
  };
  const changeSort = (column) => {
    const next = { field: column.field, direction:
      sort?.field === column.field && sort.direction === 'asc' ? 'desc' : 'asc' };
    applySort(next);
  };
  const changeSearch = (next) => {
    if (controlledSearch === undefined) setLocalSearch(next);
    onSearchChange?.(next);
    resetPage();
    emitView({ search: next });
  };
  const changeFilters = (next) => {
    if (controlledFilters === undefined) setLocalFilters(next);
    onFiltersChange?.(next);
    resetPage();
    emitView({ filters: next });
  };
  const changeFilter = (field, value) => changeFilters({ ...filters, [field]: value });
  const changeSelection = (ids) => {
    if (controlledSelected === undefined) setLocalSelected(ids);
    onSelectionChange?.(ids, rows.filter((row, index) =>
      ids.some((id) => String(id) === String(getRowId(row, index)))));
  };
  const changeImageView = (next) => {
    if (controlledImageView === undefined) setLocalImageView(next);
    onImageViewChange?.(next);
    emitView({ imageView: next });
  };
  const changeLayout = (next) => {
    if (controlledLayout === undefined) {
      setStoredLayout({ key: layoutPreferencesKey, layout: next });
    }
    onLayoutChange?.(next);
    saveLayoutPreference(layoutPreferencesKey, next);
    emitView({ layout: next });
  };
  const openImage = (value, row, column, id) => {
    if (column.onImageClick) column.onImageClick(value, row);
    else setImagePreview({ field: column.field, rowId: id });
  };
  const commitColumns = (patch) => {
    const next = { order: columnOrder, visibility: columnVisibility, widths: columnWidths, ...patch };
    setStoredColumns((current) => ({ ...current, key: columnPreferencesKey,
      ...(patch.order && controlledColumnOrder === undefined ? { order: patch.order } : {}),
      ...(patch.visibility && controlledColumnVisibility === undefined ? { visibility: patch.visibility } : {}),
      ...(patch.widths && controlledColumnWidths === undefined ? { widths: patch.widths } : {}) }));
    if (patch.order) onColumnOrderChange?.(patch.order);
    if (patch.visibility) onColumnVisibilityChange?.(patch.visibility);
    if (patch.widths) onColumnWidthsChange?.(patch.widths);
    saveColumnPreferences(columnPreferencesKey, next.order, next.visibility, next.widths);
    emitView({ ...(patch.order ? { columnOrder: patch.order } : {}),
      ...(patch.visibility ? { columnVisibility: patch.visibility } : {}),
      ...(patch.widths ? { columnWidths: patch.widths } : {}) });
  };
  const changeColumnOrder = (next) => commitColumns({ order: next });
  const changeColumnVisibility = (next) => commitColumns({ visibility: next });
  const changeColumnWidth = (field, width) => commitColumns({ widths: { ...columnWidths, [field]: width } });
  const widthFor = (column) => {
    const value = dragWidths[column.field] ?? columnWidths[column.field] ?? column.width;
    return Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : undefined;
  };
  const clampWidth = (column, value) => Math.max(column.minWidth ?? 80,
    Math.min(column.maxWidth ?? 800, Math.round(value)));
  const startResize = (event, column) => {
    if (event.button !== 0) return;
    event.preventDefault();
    resizeCleanup.current?.();
    const startX = event.clientX;
    const startWidth = event.currentTarget.parentElement.getBoundingClientRect().width;
    let nextWidth = clampWidth(column, startWidth);
    const move = (pointer) => {
      nextWidth = clampWidth(column, startWidth + pointer.clientX - startX);
      setDragWidths((current) => ({ ...current, [column.field]: nextWidth }));
    };
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
      resizeCleanup.current = null;
      setDragWidths((current) => { const next = { ...current }; delete next[column.field]; return next; });
      changeColumnWidth(column.field, nextWidth);
    };
    const cancel = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', cancel);
      resizeCleanup.current = null;
      setDragWidths((current) => { const next = { ...current }; delete next[column.field]; return next; });
    };
    resizeCleanup.current = cancel;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', cancel);
  };
  const moveColumn = (field, direction) => {
    const visibleOrder = customizableColumns.map((column) => column.field);
    const position = visibleOrder.indexOf(field);
    const neighbor = visibleOrder[position + direction];
    if (!neighbor
      || columnByField.get(field)?.pinned !== columnByField.get(neighbor)?.pinned
      || columnByField.get(field)?.reorderable === false
      || columnByField.get(neighbor)?.reorderable === false) return;
    const next = [...columnOrder];
    const index = next.indexOf(field);
    const neighborIndex = next.indexOf(neighbor);
    [next[index], next[neighborIndex]] = [next[neighborIndex], next[index]];
    changeColumnOrder(next);
  };
  const toggleColumn = (field, visible) => {
    if (columnByField.get(field)?.hideable === false
      || (!visible && preferenceVisibleFields.length <= 1)) return;
    changeColumnVisibility({ ...columnVisibility, [field]: visible });
  };
  const resetColumns = () => {
    const order = normalizeColumnOrder(columnDefaults.order, columns);
    const nextOrder = orderReadOnly ? columnOrder : order;
    const nextVisibility = visibilityReadOnly ? columnVisibility : columnDefaults.visibility;
    const nextWidths = widthsReadOnly ? columnWidths : columnDefaults.widths;
    setStoredColumns((current) => ({ ...current, key: columnPreferencesKey,
      order: controlledColumnOrder === undefined ? nextOrder : current.order,
      visibility: controlledColumnVisibility === undefined ? nextVisibility : current.visibility,
      widths: controlledColumnWidths === undefined ? nextWidths : current.widths }));
    if (!orderReadOnly) onColumnOrderChange?.(nextOrder);
    if (!visibilityReadOnly) onColumnVisibilityChange?.(nextVisibility);
    if (!widthsReadOnly) onColumnWidthsChange?.(nextWidths);
    saveColumnPreferences(columnPreferencesKey, nextOrder, nextVisibility, nextWidths);
    emitView({ columnOrder: nextOrder, columnVisibility: nextVisibility, columnWidths: nextWidths });
  };
  const viewReadOnly = {
    search: controlledSearch !== undefined && !onSearchChange,
    filters: controlledFilters !== undefined && !onFiltersChange,
    sort: controlledSort !== undefined && !onSortChange,
    imageView: controlledImageView !== undefined && !onImageViewChange,
    layout: controlledLayout !== undefined && !onLayoutChange,
    columnOrder: orderReadOnly, columnVisibility: visibilityReadOnly, columnWidths: widthsReadOnly
  };
  const sameValue = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
  /** Applies a saved, shared or controlled view through the same paths as the viewer's own changes. */
  const applyView = (raw) => {
    const next = normalizeView(raw, columns, viewOptions);
    const changed = (key) => key in next && !viewReadOnly[key] && !sameValue(next[key], currentView[key]);
    viewBatch.current = {};
    try {
      if (changed('search')) changeSearch(next.search);
      if (changed('filters')) changeFilters(next.filters);
      if (changed('sort')) applySort(next.sort);
      const columnsPatch = {};
      if (changed('columnOrder')) columnsPatch.order = next.columnOrder;
      if (changed('columnVisibility')) columnsPatch.visibility = next.columnVisibility;
      if (changed('columnWidths')) columnsPatch.widths = next.columnWidths;
      if (Object.keys(columnsPatch).length) commitColumns(columnsPatch);
      if (changed('layout')) changeLayout(next.layout);
      if (changed('imageView')) changeImageView(next.imageView);
    } finally {
      const patch = viewBatch.current;
      viewBatch.current = null;
      if (Object.keys(patch).length) onViewChange?.({ ...currentView, ...patch });
    }
  };
  const encodedViewChanges = () => encodeView(Object.fromEntries(Object.entries(currentView)
    .filter(([key, value]) => !sameValue(value, baseView[key]))));
  const viewLink = () => withViewParam(window.location.href, viewParam, encodedViewChanges());
  const copyViewLink = async () => {
    const href = viewLink();
    try {
      await navigator.clipboard.writeText(href);
      return null;
    } catch {
      return href;
    }
  };
  const updateSavedViews = (next) => {
    setStoredViews({ key: viewsKey, views: next });
    saveSavedViews(viewsKey, next);
  };
  const exportCsv = async () => {
    if (exporting) return;
    setExportError('');
    const scope = csvExport.scope ?? 'filtered';
    const exportRows = scope === 'selected'
      ? processedRows.filter((row, index) => selectedSet.has(String(getRowId(row, index))))
      : scope === 'page' ? pageRows : processedRows;
    const exportColumns = visibleColumns.filter((column) => column.type !== 'button');
    const context = { scope, columns: exportColumns, selectedIds: selected,
      search, filters, sort, pagination: { pageIndex, pageSize }, rowCount: total };
    setExporting(true);
    try {
      if (csvExport.onExport) {
        const result = await csvExport.onExport(exportRows, context);
        if (result instanceof Blob) downloadBlob(result, csvExport.filename);
        else if (result?.blob instanceof Blob) {
          downloadBlob(result.blob, result.filename ?? csvExport.filename);
        }
      } else downloadCsv(toCsv(exportRows, exportColumns), csvExport.filename);
    } catch (cause) {
      setExportError(cause?.message || words.exportError);
    } finally {
      setExporting(false);
    }
  };
  const togglePage = () => {
    const allSelected = pageIds.length > 0 && selectedPageCount === pageIds.length;
    const next = allSelected
      ? selected.filter((id) => !pageIds.some((pageId) => String(pageId) === String(id)))
      : [...selected, ...pageIds.filter((id) => !selectedSet.has(String(id)))];
    changeSelection(next);
  };
  const updateEdit = (event, originalRow, column, id) => {
    const key = String(id);
    const currentValue = saveMode
      ? drafts[key]?.[column.field] ?? originalRow?.[column.field]
      : originalRow?.[column.field];
    let value;
    if (column.type === 'file') value = column.multiple
      ? Array.from(event.target.files ?? []) : event.target.files?.[0] ?? null;
    else if (column.type === 'checkbox' || column.type === 'switch') {
      value = event.target.checked;
    } else if (column.type === 'radio') {
      value = column.options?.find((option) => String(option.value) === event.target.value)?.value
        ?? event.target.value;
    } else if (column.type === 'checkbox-group') {
      const optionValue = column.options?.find((option) =>
        String(option.value) === event.target.value)?.value ?? event.target.value;
      const previous = Array.isArray(currentValue) ? currentValue : [];
      value = event.target.checked
        ? [...previous.filter((item) => String(item) !== String(optionValue)), optionValue]
        : previous.filter((item) => String(item) !== String(optionValue));
    } else value = event.target.value;
    if (!saveMode) {
      if (column.onValueChange) column.onValueChange(value, originalRow, event);
      else column.onChange?.(event, originalRow);
      return;
    }
    const draft = { ...originalRow, ...drafts[key], [column.field]: value };
    setDrafts((current) => ({ ...current, [key]: draft }));
    setSaveErrors((current) => ({ ...current, [key]: '' }));
    if (column.validate) {
      const message = column.validate(value, draft) || '';
      setValidation((current) => ({
        ...current, [key]: { ...current[key], [column.field]: message }
      }));
    }
  };
  const clearDraft = (key) => {
    setDrafts((current) => { const next = { ...current }; delete next[key]; return next; });
    setValidation((current) => { const next = { ...current }; delete next[key]; return next; });
    setSaveErrors((current) => { const next = { ...current }; delete next[key]; return next; });
    setFileVersions((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
  };
  const saveRow = async (id, originalRow) => {
    const key = String(id);
    const draft = drafts[key];
    if (!draft || !onSave) return;
    const errors = {};
    for (const column of columns) {
      if (column.validate) {
        const message = column.validate(draft[column.field], draft);
        if (message) errors[column.field] = message;
      }
    }
    if (Object.keys(errors).length) {
      setValidation((current) => ({ ...current, [key]: errors }));
      return;
    }
    setSaving((current) => ({ ...current, [key]: true }));
    try {
      await onSave(draft, originalRow);
      clearDraft(key);
    } catch (cause) {
      setSaveErrors((current) => ({ ...current, [key]: cause?.message || 'No se pudo guardar' }));
    } finally {
      setSaving((current) => ({ ...current, [key]: false }));
    }
  };

  latestApplyView.current = () => applyView({ ...baseView, ...(readViewParam(viewParam) ?? {}) });
  const syncedView = syncViewToUrl ? encodedViewChanges() : null;
  useEffect(() => {
    if (!syncedView || typeof window === 'undefined') return undefined;
    const timer = setTimeout(() => {
      try {
        const next = withViewParam(window.location.href, viewParam, syncedView);
        if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
      } catch {
        // Some embedded browsers forbid history changes; the table keeps working.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [syncedView, viewParam]);
  useEffect(() => {
    if (!syncViewToUrl || typeof window === 'undefined') return undefined;
    const onPopState = () => latestApplyView.current?.();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncViewToUrl]);
  useEffect(() => {
    // A shared link or defaultView seeded local state; tell the app so remote data can follow.
    if (!initialView || initialViewAnnounced.current) return;
    initialViewAnnounced.current = true;
    const seeded = initialView.view;
    const report = [
      ['search', controlledSearch, onSearchChange], ['filters', controlledFilters, onFiltersChange],
      ['sort', controlledSort, onSortChange], ['imageView', controlledImageView, onImageViewChange],
      ['layout', controlledLayout, onLayoutChange],
      ['columnOrder', controlledColumnOrder, onColumnOrderChange],
      ['columnVisibility', controlledColumnVisibility, onColumnVisibilityChange],
      ['columnWidths', controlledColumnWidths, onColumnWidthsChange]
    ];
    for (const [key, controlled, callback] of report) {
      if (key in seeded && initialView.carried.has(key) && callback && (controlled === undefined || !sameValue(controlled, seeded[key]))) {
        callback(seeded[key]);
      }
    }
    if (initialView.fromUrl) onViewChange?.(currentView);
  }, []);

  return (
    <div className={`dt-container ${className}`.trim()} lang={activeLocale}>
      {(showSearch || showImageViewControl || showColumnControl || showLayoutControl || showExport || showViewMenu) && <div className="dt-toolbar">
        {showSearch && <label className="dt-search-label">
          <span className="dt-visually-hidden">{words.search}</span>
          <input className="dt-control dt-search" type="search" value={search ?? ''}
            placeholder={searchPlaceholder} onChange={(event) => changeSearch(event.target.value)} />
        </label>}
        {showLayoutControl && <div className="dt-layout-control" role="group" aria-label={words.layout}>
          <button type="button" className="dt-button" aria-pressed={layout === 'table'}
            disabled={controlledLayout !== undefined && !onLayoutChange}
            onClick={() => changeLayout('table')}>{words.layoutTable}</button>
          <button type="button" className="dt-button" aria-pressed={layout === 'gallery'}
            disabled={controlledLayout !== undefined && !onLayoutChange}
            onClick={() => changeLayout('gallery')}>{words.layoutGallery}</button>
        </div>}
        {showImageViewControl && layout === 'table' && <label className="dt-image-view-label">{words.imageView}
          <select className="dt-control" value={imageView}
            disabled={controlledImageView !== undefined && !onImageViewChange}
            onChange={(event) => changeImageView(event.target.value)}>
            <option value="avatar">{words.imageAvatar}</option>
            <option value="thumbnail">{words.imageThumbnail}</option>
            <option value="large">{words.imageLarge}</option>
            <option value="hidden">{words.imageHidden}</option>
          </select>
        </label>}
        {showColumnControl && layout === 'table' && <ColumnControls columns={customizableColumns}
          visibleFields={preferenceVisibleFields} onMove={moveColumn} onToggle={toggleColumn}
          onReset={resetColumns} orderReadOnly={orderReadOnly}
          visibilityReadOnly={visibilityReadOnly} labels={words} />}
        {showViewMenu && <ViewMenu savedViews={savedViews} currentView={currentView}
          isCurrent={(saved) => viewsEqual(normalizeView(saved, columns, viewOptions), currentView)}
          canSave={Boolean(viewsKey)} canShare={linksEnabled}
          onSave={(name, view) => updateSavedViews(upsertSavedView(savedViews, name, view))}
          onApply={(saved) => applyView(saved.view)}
          onDelete={(id) => updateSavedViews(savedViews.filter((saved) => saved.id !== id))}
          onCopyLink={copyViewLink} labels={words} />}
        {showExport && <button type="button" className="dt-button" onClick={exportCsv}
          disabled={loading || exporting || (csvExport.scope === 'selected' && selected.length === 0)}>
          <ActionIcon name="download" />{exporting ? words.exportingCsv : words.exportCsv}
        </button>}
      </div>}
      {error && <div className="dt-message dt-error" role="alert">{error}</div>}
      {exportError && <div className="dt-message dt-error" role="alert">{exportError}</div>}
      {selectable && selected.length > 0 && bulkActionItems.length > 0 &&
        <div className="dt-bulk-bar" role="toolbar" aria-label={words.bulkActions}>
          <strong aria-live="polite">{words.selectedCount(selected.length)}</strong>
          <div className="dt-actions">
            {bulkActionItems.map((action, index) => <ActionButton key={action.id ?? index}
              action={action} onClick={(event) => action.onClick?.(
                rows.filter((row, rowIndex) => selectedSet.has(String(getRowId(row, rowIndex)))),
                selected, event)} />)}
            <button type="button" className="dt-button" onClick={() => changeSelection([])}>
              {words.clearSelection}</button>
          </div>
        </div>}
      {layout === 'gallery' && <GalleryView caption={caption} rows={pageRows}
        imageColumn={galleryImageColumn} titleField={galleryTitleField}
        descriptionField={galleryDescriptionField} getRowId={getRowId}
        selectedSet={selectedSet} selectable={selectable}
        selectedPageCount={selectedPageCount} onTogglePage={togglePage}
        onSelect={(id) => {
          const key = String(id);
          changeSelection(selectedSet.has(key)
            ? selected.filter((item) => String(item) !== key)
            : [...selected, id]);
        }}
        actions={actionItems}
        sortColumns={gallerySortColumns} filterColumns={galleryFilterColumns}
        sort={sort} filters={filters}
        sortReadOnly={controlledSort !== undefined && !onSortChange}
        filterReadOnly={controlledFilters !== undefined && !onFiltersChange}
        onSortField={(field) => applySort(field ? { field, direction: 'asc' } : null)}
        onSortDirection={() => {
          if (sort) applySort({ field: sort.field,
            direction: sort.direction === 'asc' ? 'desc' : 'asc' });
        }}
        onFilter={changeFilter} gallery={gallery}
        renderAction={(action, row, index) => <ActionButton key={action.id ?? index}
          action={action} onClick={(event) => action.onClick?.(row, event)} />}
        onImageOpen={(value, row, id) => openImage(value, row, galleryImageColumn, id)}
        loading={loading} loadingMessage={loadingMessage} emptyMessage={emptyMessage}
        labels={words} />}
      {layout === 'table' &&
      <div className={`dt-scroll ${virtualEnabled ? 'dt-scroll-virtual' : ''}`}
        ref={scrollRef} tabIndex={virtualEnabled ? 0 : undefined}
        style={virtualEnabled ? { maxHeight: virtualHeight } : undefined}>
        <table className={`dt-table ${fixedLayout ? 'dt-table-resizable' : ''} ${virtualEnabled ? 'dt-table-virtual' : ''}`}
          style={fixedLayout ? { width: visibleColumns.reduce((sum, column) =>
            sum + (widthFor(column) ?? 160), (selectable ? 42 : 0) + (hasActions ? 160 : 0)),
            minWidth: 0 } : undefined}
          aria-busy={loading} aria-rowcount={virtualEnabled ? pageRows.length + 1 : undefined}>
          {caption && <caption>{caption}</caption>}
          {fixedLayout && <colgroup>
            {selectable && <col style={{ width: 42 }} />}
            {visibleColumns.map((column) => <col key={column.field}
              style={{ width: widthFor(column) ?? 160 }} />)}
            {hasActions && <col style={{ width: 160 }} />}
          </colgroup>}
          <thead>
            <tr>
              {selectable && <th scope="col" className={`dt-selection ${fixedLayout ? 'dt-pinned-left' : ''}`}
                style={fixedLayout ? { left: 0 } : undefined}>
                <SelectionHeader checked={pageIds.length > 0 && selectedPageCount === pageIds.length}
                  mixed={selectedPageCount > 0 && selectedPageCount < pageIds.length}
                  onChange={togglePage} label={words.selectPage} />
              </th>}
              {visibleColumns.map((column) => {
                const canSort = (sortable || column.sortable) && column.sortable !== false;
                const direction = sort?.field === column.field ? sort.direction : null;
                return <th scope="col" key={column.field}
                  className={[resizableColumns && 'dt-resizable-heading', pinClass(column)].filter(Boolean).join(' ') || undefined}
                  style={pinStyle(column)}
                  aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined}>
                  {canSort
                    ? <button type="button" className="dt-sort" onClick={() => changeSort(column)}>
                        {column.headerName ?? column.field}
                        <span aria-hidden="true" className="dt-sort-icon">
                          {direction === 'asc' ? '↑' : direction === 'desc' ? '↓' : '↕'}
                        </span>
                      </button>
                    : column.headerName ?? column.field}
                  {resizableColumns && column.resizable !== false && <span
                    role="separator" tabIndex={0} aria-orientation="vertical"
                    aria-label={words.resizeColumn(column.headerName ?? column.field)}
                    aria-valuemin={column.minWidth ?? 80} aria-valuemax={column.maxWidth ?? 800}
                    aria-valuenow={widthFor(column) ?? 160}
                    className="dt-resize-handle"
                    onPointerDown={(event) => startResize(event, column)}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                      event.preventDefault();
                      changeColumnWidth(column.field, clampWidth(column,
                        (widthFor(column) ?? event.currentTarget.parentElement.getBoundingClientRect().width)
                        + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 25 : 10)));
                    }} />}
                </th>;
              })}
              {hasActions && <th scope="col" className={pinActions ? 'dt-pinned-right' : undefined}
                style={pinActions ? { right: 0 } : undefined}>{actionsHeader}</th>}
            </tr>
            {visibleColumns.some((column) => column.filterable) && <tr className="dt-filter-row">
              {selectable && <th role="presentation" className={fixedLayout ? 'dt-pinned-left' : undefined}
                style={fixedLayout ? { left: 0 } : undefined} />}
              {visibleColumns.map((column) => <th role="presentation" key={column.field}
                className={pinClass(column)} style={pinStyle(column)}>
                {column.filterable && <input className="dt-control" type="search"
                  aria-label={words.filter(column.headerName ?? column.field)}
                  value={filters[column.field] ?? ''} placeholder={words.filterPlaceholder}
                  onChange={(event) => changeFilter(column.field, event.target.value)} />}
              </th>)}
              {hasActions && <th role="presentation" className={pinActions ? 'dt-pinned-right' : undefined}
                style={pinActions ? { right: 0 } : undefined} />}
            </tr>}
          </thead>
          <tbody>
            {virtualEnabled && topSpacer > 0 && <tr aria-hidden="true" className="dt-virtual-spacer">
              <td colSpan={Math.max(colSpan, 1)} style={{ height: topSpacer }} /></tr>}
            {loading ? <tr><td className="dt-empty" colSpan={Math.max(colSpan, 1)}
              role="status">{loadingMessage}</td></tr>
              : pageRows.length === 0 ? <tr><td className="dt-empty"
                colSpan={Math.max(colSpan, 1)}>{emptyMessage}</td></tr>
              : renderedRows.map(({ row: originalRow, index: rowIndex, item }) => {
                const id = getRowId(originalRow, rowIndex);
                const key = String(id);
                const row = saveMode ? drafts[key] ?? originalRow : originalRow;
                const disabled = Boolean(saving[key]);
                return <tr key={id} data-index={item?.index}
                  ref={item ? rowVirtualizer.measureElement : undefined}
                  aria-rowindex={item ? rowIndex + 2 : undefined}
                  aria-selected={selectable ? selectedSet.has(key) : undefined}>
                  {selectable && <td className={`dt-selection ${fixedLayout ? 'dt-pinned-left' : ''}`}
                    style={fixedLayout ? { left: 0 } : undefined}>
                    <input type="checkbox" checked={selectedSet.has(key)}
                      aria-label={words.selectRow(id)}
                      onChange={() => changeSelection(selectedSet.has(key)
                        ? selected.filter((item) => String(item) !== key)
                        : [...selected, id])} />
                  </td>}
                  {visibleColumns.map((column) => {
                    const fieldError = validation[key]?.[column.field];
                    const errorId = `${errorPrefix}-${key}-${column.field}`;
                    return <td key={column.field} data-label={column.headerName ?? column.field}
                      className={pinClass(column)} style={pinStyle(column)}>
                      {cellContent({ row, column, rowIndex, rowId: id, imageView, imageOpenLabel: words.imageOpen,
                        onImageOpen: (value, currentRow, imageColumn) => {
                          openImage(value, currentRow, imageColumn, id);
                        }, editable, saveMode, error: fieldError,
                        errorId, disabled, fileVersion: fileVersions[key] ?? 0,
                        selectOptionLabel: words.selectOption, words,
                        onEdit: (event) => updateEdit(event, originalRow, column, id) })}
                      {fieldError && <span className="dt-field-error" id={errorId}>{fieldError}</span>}
                    </td>;
                  })}
                  {hasActions && <td data-label={actionsHeader}
                    className={pinActions ? 'dt-pinned-right' : undefined}
                    style={pinActions ? { right: 0 } : undefined}>
                    <div className="dt-actions">
                      {actionItems.map((action, index) => <ActionButton key={action.id ?? index}
                        action={action} disabled={disabled}
                        onClick={(event) => legacyEditActions
                          ? action.onClick?.(event, originalRow)
                          : action.onClick?.(originalRow, event)} />)}
                      {saveMode && drafts[key] && <>
                        <button type="button" className="dt-button dt-primary"
                          disabled={disabled || !onSave} onClick={() => saveRow(id, originalRow)}>
                          <ActionIcon name="check" />
                          {disabled ? loadingMessage : saveLabel}
                        </button>
                        <button type="button" className="dt-button" disabled={disabled}
                          onClick={() => { clearDraft(key); onCancel?.(originalRow); }}>
                          <ActionIcon name="close" />
                          {cancelLabel}
                        </button>
                      </>}
                    </div>
                    {saveErrors[key] && <span className="dt-field-error" role="alert">{saveErrors[key]}</span>}
                  </td>}
                </tr>;
              })}
            {virtualEnabled && bottomSpacer > 0 && <tr aria-hidden="true" className="dt-virtual-spacer">
              <td colSpan={Math.max(colSpan, 1)} style={{ height: bottomSpacer }} /></tr>}
          </tbody>
        </table>
      </div>}
      {showPagination && <div className="dt-pagination">
        <span aria-live="polite">{words.range(total === 0 ? 0 : pageIndex * pageSize + 1,
          Math.min((pageIndex + 1) * pageSize, total), total)}</span>
        <div className="dt-page-actions">
          <label>{words.rowsPerPage}
            <select className="dt-control" value={pageSize}
              onChange={(event) => changePage({ pageIndex: 0, pageSize: Number(event.target.value) })}>
              {[10, 25, 50, 100].includes(pageSize) ? [10, 25, 50, 100].map((size) =>
                <option key={size} value={size}>{size}</option>)
                : [pageSize, 10, 25, 50, 100].map((size) =>
                  <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="button" className="dt-button" disabled={pageIndex === 0 || loading}
            onClick={() => changePage({ pageIndex: pageIndex - 1, pageSize })}>{previousLabel}</button>
          <button type="button" className="dt-button" disabled={pageIndex >= maxPage || loading}
            onClick={() => changePage({ pageIndex: pageIndex + 1, pageSize })}>{nextLabel}</button>
        </div>
      </div>}
      <ImagePreview entry={previewEntry} previous={previewEntries[previewIndex - 1]}
        next={previewEntries[previewIndex + 1]}
        onPrevious={() => setImagePreview({ ...imagePreview, rowId: previewEntries[previewIndex - 1].rowId })}
        onNext={() => setImagePreview({ ...imagePreview, rowId: previewEntries[previewIndex + 1].rowId })}
        onClose={() => setImagePreview(null)} labels={words} />
    </div>
  );
}
