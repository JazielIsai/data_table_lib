import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { filterRows, paginateRows, sortRows } from './rowModel.js';
import { filterKind, filterOptions, isEmptyFilter } from './filterValues.js';
import { imageDetails } from './ImageCell.jsx';
import { ActionButton } from './cells.jsx';
import { ImagePreview } from './ImagePreview.jsx';
import { GalleryView } from './GalleryView.jsx';
import { normalizeColumnOrder } from './columnState.js';
import { columnDefaultsFor, useColumnLayout } from './useColumnLayout.js';
import { loadLayoutPreference, saveLayoutPreference } from './layoutState.js';
import { routerUrl, useInitialView, useViewActions } from './useTableView.js';
import { resolveLocale } from './locales.js';
import { useRowEditing } from './useRowEditing.js';
import { useRowImport } from './useRowImport.js';
import { usePhotoUploads } from './usePhotoUploads.js';
import { ImportDialog } from './ImportDialog.jsx';
import { PrintFrame } from './PrintFrame.jsx';
import { joinClasses } from './classNames.js';
import { useCsvExport } from './useCsvExport.js';
import { useVirtualRows } from './useVirtualRows.js';
import { columnTotals, hasTotals } from './totals.js';
import { useExpandedRows } from './useExpandedRows.js';
import { useRemoteRows } from './useRemoteRows.js';
import { TableToolbar } from './TableToolbar.jsx';
import { TableGrid } from './TableGrid.jsx';
import { TablePagination } from './TablePagination.jsx';

const defaultId = (row, index) => row?.id ?? index;
const initialPage = { pageIndex: 0, pageSize: 10 };

export function DataTable({
  columns: suppliedColumns = [], imageLoader, rows: suppliedRows = [], actions = [], bulkActions = [], caption, editable = false,
  legacyEditActions = false, getRowId = defaultId,
  actionsHeader: customActionsHeader, emptyMessage: customEmptyMessage, className = '',
  sortable = false, sort: controlledSort, onSortChange,
  searchable = false, search: controlledSearch, onSearchChange,
  searchPlaceholder: customSearchPlaceholder, filters: controlledFilters, onFiltersChange,
  paginationEnabled: paginationProp = false, pagination: controlledPagination, onPaginationChange,
  virtualization = false,
  manualSorting: manualSortingProp = false, manualFiltering: manualFilteringProp = false,
  manualPagination: manualPaginationProp = false, rowCount: rowCountProp, loadRows, refreshKey,
  totals: totalsProp, totalLabel,
  renderDetail, canExpand, expandedRowIds, defaultExpandedRowIds, onExpandedChange,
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
  rowSchema, rowImport, loading: loadingProp = false, error, onRetry, refreshing: refreshingProp = false, loadingMessage: customLoadingMessage,
  editMode = 'immediate', onSave, onCancel, cellNavigation,
  previousLabel: customPreviousLabel, nextLabel: customNextLabel,
  saveLabel: customSaveLabel, cancelLabel: customCancelLabel,
  locale = 'es', labels = {}, colorScheme = 'auto', classNames = {}
}) {
  // The table's image loader applies to image columns that have none of their own.
  const columns = useMemo(() => !imageLoader ? suppliedColumns : suppliedColumns.map((column) =>
    column.type === 'image' && column.imageLoader === undefined ? { ...column, imageLoader } : column),
  [suppliedColumns, imageLoader]);
  const { code: activeLocale, words: localeWords } = resolveLocale(locale);
  const words = { ...localeWords, ...labels };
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
  const columnDefaults = columnDefaultsFor({ columns, defaultColumnOrder, defaultColumnVisibility,
    defaultColumnWidths });
  // What a view looks like before anyone changes it; links store only the differences.
  const baseView = { search: '', filters: {}, sort: null,
    columnOrder: normalizeColumnOrder(columnDefaults.order, columns),
    columnVisibility: columnDefaults.visibility, columnWidths: columnDefaults.widths,
    layout: defaultLayout, imageView: defaultImageView };
  const initialView = useInitialView({ linksEnabled, viewParam, baseView, defaultView, columns,
    viewOptions, columnPreferencesKey, layoutPreferencesKey, router: routerUrl(syncViewToUrl) });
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
  const [imagePreview, setImagePreview] = useState(null);
  const scrollRef = useRef(null);
  const pageResetQueued = useRef(false);
  const visibleFieldsRef = useRef(null);
  const errorPrefix = useId().replace(/:/g, '');

  useEffect(() => {
    if (storedLayout.key !== layoutPreferencesKey) {
      setStoredLayout(loadLayoutPreference(layoutPreferencesKey, defaultLayout));
    }
  }, [layoutPreferencesKey, storedLayout.key]);

  const fromView = (key, local) => controlledView?.[key] !== undefined ? controlledView[key] : local;
  const sort = controlledSort !== undefined ? controlledSort : fromView('sort', localSort);
  const search = controlledSearch !== undefined ? controlledSearch : fromView('search', localSearch);
  const filters = controlledFilters !== undefined ? controlledFilters : fromView('filters', localFilters);
  const pagination = controlledPagination ?? localPagination;
  const selected = controlledSelected !== undefined ? controlledSelected : localSelected;
  const imageView = controlledImageView ?? fromView('imageView', localImageView);
  const requestedLayout = controlledLayout ?? fromView('layout', localLayout);
  // With loadRows the table asks for each page itself and treats the answer as final.
  const remote = useRemoteRows({ loadRows, refreshKey, search, filters, sort, words,
    pageIndex: Math.max(0, Number(pagination.pageIndex) || 0),
    pageSize: Math.max(1, Number(pagination.pageSize) || 10) });
  const rows = remote.enabled ? remote.rows : suppliedRows;
  const rowCount = remote.enabled ? remote.total : rowCountProp;
  // Totals from the API answer (loadRows) unless the app passes its own.
  const serverTotals = totalsProp ?? (remote.enabled ? remote.totals : undefined);
  const manualSorting = manualSortingProp || remote.enabled;
  const manualFiltering = manualFilteringProp || remote.enabled;
  const manualPagination = manualPaginationProp || remote.enabled;
  const paginationEnabled = paginationProp || remote.enabled;
  const loading = loadingProp || remote.loading;
  const refreshing = refreshingProp || remote.refreshing;
  const saveMode = editable && editMode === 'save';
  const { exporting, exportError, runExport, printJob, endPrint } = useCsvExport({ csvExport, words,
    printDefaults: { title: typeof caption === 'string' ? caption : undefined, locale: activeLocale } });
  const importState = useRowImport({ rowImport, columns, rowSchema: editable ? rowSchema : undefined, words });
  const { drafts, validation, saving, saveErrors, fileVersions, updateEdit, setValue, clearDraft, saveRow } =
    useRowEditing({ columns, saveMode, rowSchema, visibleFieldsRef, saveError: words.saveError, onSave: onSave && remote.enabled
      ? async (draft, originalRow) => { await onSave(draft, originalRow); remote.retry(); }
      : onSave });
  const photoUploads = usePhotoUploads({ setValue, words });
  const expanded = useExpandedRows({ controlled: expandedRowIds, defaultIds: defaultExpandedRowIds,
    onChange: onExpandedChange });
  const actionItems = Array.isArray(actions) ? actions : [];
  const bulkActionItems = Array.isArray(bulkActions) ? bulkActions : [];
  const hasActions = actionItems.length > 0 || saveMode;
  const emitViewRef = useRef(null);
  const emitView = (patch) => emitViewRef.current?.(patch);
  const {
    columnOrder, columnVisibility, columnWidths, columnByField, customizableColumns,
    preferenceVisibleFields, visibleColumns, orderReadOnly, visibilityReadOnly,
    widthFor, clampWidth, fixedLayout, pinStyle, pinClass, commitColumns, changeColumnWidth,
    startResize, moveColumn, toggleColumn, resetColumns
  } = useColumnLayout({ columns, columnDefaults, columnPreferencesKey, seed, fromView, imageView,
    controlledColumnOrder, onColumnOrderChange, controlledColumnVisibility, onColumnVisibilityChange,
    controlledColumnWidths, onColumnWidthsChange, resizableColumns, pinActions, selectable,
    detailToggle: typeof renderDetail === 'function',
    hasActions, emitView });
  const hasImageColumns = columns.some((column) => column.type === 'image' && !column.hidden);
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
    && column.type !== 'image' && filterKind(column) !== null);
  const showSearch = searchable || controlledSearch !== undefined;
  const showImageViewControl = allowImageViewChange && hasImageColumns;
  const showColumnControl = allowColumnCustomization && customizableColumns.length > 0;
  const showLayoutControl = !editable && Boolean(galleryImageColumn) && allowLayoutChange;
  const showPagination = paginationEnabled || controlledPagination !== undefined;
  const showExport = Boolean(csvExport);
  const showViewMenu = Boolean(viewsKey) || linksEnabled;
  visibleFieldsRef.current = new Set(visibleColumns.map((column) => String(column.field)));
  const hasDetail = typeof renderDetail === 'function';
  const detailOpen = useCallback((row, key) => hasDetail && expanded.expandedSet.has(key)
    && (!canExpand || canExpand(row)), [hasDetail, expanded.expandedSet, canExpand]);
  const colSpan = visibleColumns.length + (selectable ? 1 : 0) + (hasDetail ? 1 : 0) + (hasActions ? 1 : 0);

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
  // Totals cover every filtered row. With one page from a server only its totals are true.
  const showTotals = layout === 'table' && !loading && pageRows.length > 0
    && hasTotals(visibleColumns, serverTotals);
  // Every column's total, keyed by field; the footer shows the visible ones. `columns` is stable
  // between renders, unlike visibleColumns, so scrolling or typing does not add up again.
  const totalsByField = useMemo(() => showTotals ? columnTotals(processedRows, columns,
    { serverTotals, localAllowed: !manualPagination }) : null,
  [showTotals, processedRows, columns, serverTotals, manualPagination]);
  const missingServerTotals = showTotals && manualPagination && visibleColumns.some((column) =>
    column.total && !(serverTotals && Object.hasOwn(serverTotals, column.field)));
  const warnedTotals = useRef(false);
  useEffect(() => {
    if (!missingServerTotals || warnedTotals.current) return;
    warnedTotals.current = true;
    console.warn('data_table_lib: with manualPagination or remote data the table only has one page. '
      + 'Pass the totals from your API in the `totals` prop; until then the footer stays empty.');
  }, [missingServerTotals]);
  const footer = totalsByField && {
    values: totalsByField,
    label: typeof totalLabel === 'function' ? totalLabel(total) : totalLabel ?? words.totalLabel(total)
  };
  const { virtualEnabled, virtualHeight, renderedRows, topSpacer, bottomSpacer, measureElement,
    scrollToRow } =
    useVirtualRows({ virtualization, layout, pageRows, getRowId, scrollRef, isOpen: detailOpen,
      resetKeys: [search, JSON.stringify(filters ?? {}), sort?.field, sort?.direction, pageIndex, pageSize] });
  // The viewer walks every filtered row, not only the current page.
  const previewColumn = imagePreview && columnByField.get(imagePreview.field);
  const previewEntries = previewColumn ? processedRows.map((row, index) => ({
    ...imageDetails(row?.[previewColumn.field], row, previewColumn, words, 'preview'), row,
    rowId: getRowId === defaultId ? row?.id : getRowId(row, index)
  })).filter((entry) => entry.source) : [];
  // Same object first; after a data refresh, the same row id.
  const samePreviewRow = previewEntries.findIndex((entry) => entry.row === imagePreview?.row);
  const previewIndex = samePreviewRow !== -1 || imagePreview?.rowId == null ? samePreviewRow
    : previewEntries.findIndex((entry) => String(entry.rowId) === String(imagePreview.rowId));
  const showPreviewAt = (index) => setImagePreview({ ...imagePreview,
    row: previewEntries[index].row, rowId: previewEntries[index].rowId });
  const selectedSet = new Set(selected.map(String));
  const pageIds = pageRows.map((row, index) => getRowId(row, index));
  const selectedPageCount = pageIds.filter((id) => selectedSet.has(String(id))).length;

  const currentView = { search: search ?? '', filters: filters ?? {}, sort: sort ?? null,
    columnOrder, columnVisibility, columnWidths, layout, imageView };
  const changePage = (next) => {
    const value = { pageIndex: Math.max(0, next.pageIndex), pageSize: next.pageSize };
    if (controlledPagination === undefined) setLocalPagination(value);
    onPaginationChange?.(value);
  };
  // Applying a view changes search, filters and sort together; go back to page 1 only once.
  const resetPage = () => {
    if (!showPagination || pageIndex === 0 || pageResetQueued.current) return;
    pageResetQueued.current = true;
    queueMicrotask(() => { pageResetQueued.current = false; });
    changePage({ pageIndex: 0, pageSize });
  };
  // A controlled value without its callback cannot change, so it reports nothing either.
  const readOnly = {
    sort: controlledSort !== undefined && !onSortChange,
    search: controlledSearch !== undefined && !onSearchChange,
    filters: controlledFilters !== undefined && !onFiltersChange,
    imageView: controlledImageView !== undefined && !onImageViewChange,
    layout: controlledLayout !== undefined && !onLayoutChange
  };
  const applySort = (next) => {
    if (readOnly.sort) return;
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
    if (readOnly.search) return;
    if (controlledSearch === undefined) setLocalSearch(next);
    onSearchChange?.(next);
    resetPage();
    emitView({ search: next });
  };
  const changeFilters = (next) => {
    if (readOnly.filters) return;
    if (controlledFilters === undefined) setLocalFilters(next);
    onFiltersChange?.(next);
    resetPage();
    emitView({ filters: next });
  };
  const changeFilter = (field, value) => {
    const column = columns.find((item) => item.field === field);
    if (filterKind(column) !== 'text' && isEmptyFilter(value)) {
      const { [field]: _removed, ...rest } = filters ?? {};
      changeFilters(rest);
    } else changeFilters({ ...filters, [field]: value });
  };
  // Choices of 'options' filters come from every row received, not only the filtered ones.
  // A server sends only matching rows, so there the list also keeps what it saw and what is chosen.
  const seenOptionValues = useRef(new Map());
  const manualFilters = manualFiltering ? filters : null;
  const optionsByField = useMemo(() => Object.fromEntries(columns
    .filter((column) => filterKind(column) === 'options')
    .map((column) => {
      const chosen = Array.isArray(manualFilters?.[column.field]) ? manualFilters[column.field] : [];
      const extra = manualFilters ? [...(seenOptionValues.current.get(column.field) ?? []), ...chosen] : [];
      const options = filterOptions(column, rows, { yes: words.yes, no: words.no }, activeLocale, extra);
      if (manualFilters) seenOptionValues.current.set(column.field, options.map((option) => option.value));
      return [column.field, options];
    })),
  [columns, rows, words.yes, words.no, activeLocale, manualFilters]);
  const filterReadOnly = controlledFilters !== undefined && !onFiltersChange;
  const changeSelection = (ids) => {
    if (controlledSelected === undefined) setLocalSelected(ids);
    onSelectionChange?.(ids, rows.filter((row, index) =>
      ids.some((id) => String(id) === String(getRowId(row, index)))));
  };
  const changeImageView = (next) => {
    if (readOnly.imageView) return;
    if (controlledImageView === undefined) setLocalImageView(next);
    onImageViewChange?.(next);
    emitView({ imageView: next });
  };
  const changeLayout = (next) => {
    if (readOnly.layout) return;
    if (controlledLayout === undefined) {
      setStoredLayout({ key: layoutPreferencesKey, layout: next });
    }
    onLayoutChange?.(next);
    saveLayoutPreference(layoutPreferencesKey, next);
    emitView({ layout: next });
  };
  const openImage = (value, row, column, id) => {
    if (column.onImageClick) column.onImageClick(value, row);
    else {
      // Edited cells pass their draft; the viewer needs the loaded row.
      const target = processedRows.includes(row) ? row
        : pageRows.find((item, index) => String(getRowId(item, index)) === String(id));
      setImagePreview({ field: column.field, row: target,
        rowId: getRowId === defaultId ? target?.id : id });
    }
  };
  const footerLabel = (count) => typeof totalLabel === 'function' ? totalLabel(count)
    : totalLabel ?? words.totalLabel(count);
  // Exported totals add up the rows that go out; server-only totals go with the filtered rows.
  const exportTotals = (exportColumns, scope) => {
    if (!hasTotals(exportColumns, serverTotals)) return undefined;
    const serverOnly = scope === 'filtered' && serverTotals ? Object.fromEntries(Object.entries(serverTotals)
      .filter(([field]) => !columnByField.get(field)?.total)) : undefined;
    return { of: (list) => columnTotals(list, exportColumns, { serverTotals: serverOnly, localAllowed: true }),
      label: footerLabel, plainLabel: words.totalLabel };
  };
  const exportCsv = (format) => {
    const scope = csvExport.scope ?? 'filtered';
    const exportColumns = visibleColumns.filter((column) => column.type !== 'button');
    runExport({
      format,
      scope,
      rows: scope === 'selected'
        ? processedRows.filter((row, index) => selectedSet.has(String(getRowId(row, index))))
        : scope === 'page' ? pageRows
        // Remote tables only hold one page; export asks for every filtered row.
        : remote.enabled && !csvExport.onExport ? remote.fetchAll : processedRows,
      columns: exportColumns,
      totals: exportTotals(exportColumns, scope),
      context: { selectedIds: selected, search, filters, sort,
        pagination: { pageIndex, pageSize }, rowCount: total }
    });
  };
  const togglePage = () => {
    const allSelected = pageIds.length > 0 && selectedPageCount === pageIds.length;
    const next = allSelected
      ? selected.filter((id) => !pageIds.some((pageId) => String(pageId) === String(id)))
      : [...selected, ...pageIds.filter((id) => !selectedSet.has(String(id)))];
    changeSelection(next);
  };

  const { savedViews, applyView, copyViewLink, updateSavedViews } = useViewActions({
    initialView, currentView, baseView, columns, viewOptions, viewParam, viewsKey, syncViewToUrl,
    onViewChange, emitViewRef,
    controlled: {
      search: [controlledSearch, onSearchChange], filters: [controlledFilters, onFiltersChange],
      sort: [controlledSort, onSortChange], imageView: [controlledImageView, onImageViewChange],
      layout: [controlledLayout, onLayoutChange],
      columnOrder: [controlledColumnOrder, onColumnOrderChange],
      columnVisibility: [controlledColumnVisibility, onColumnVisibilityChange],
      columnWidths: [controlledColumnWidths, onColumnWidthsChange]
    },
    actions: { changeSearch, changeFilters, applySort, commitColumns, changeLayout, changeImageView }
  });

  return (
    <div className={joinClasses('dt-container', refreshing && 'dt-refreshing', className, classNames.root)}
      lang={activeLocale}
      data-dt-scheme={colorScheme === 'light' || colorScheme === 'dark' ? colorScheme : 'auto'}>
      {(showSearch || showImageViewControl || showColumnControl || showLayoutControl || showExport || showViewMenu || importState.enabled) && <TableToolbar toolbarClassName={classNames.toolbar} {...{
        words, searchPlaceholder, search, changeSearch, showSearch, showLayoutControl,
        layout, controlledLayout, onLayoutChange, changeLayout, showImageViewControl, imageView,
        controlledImageView, onImageViewChange, changeImageView, showColumnControl, customizableColumns, preferenceVisibleFields,
        moveColumn, toggleColumn, resetColumns, orderReadOnly, visibilityReadOnly, showViewMenu,
        savedViews, currentView, columns, viewOptions, viewsKey, linksEnabled,
        updateSavedViews, applyView, copyViewLink, showExport, exportCsv, loading,
        exporting, csvExport, selected, importState
      }} />}
      {error && !onRetry && <div className="dt-message dt-error" role="alert">{error}</div>}
      {[remote.error && [remote.error, remote.retry], error && onRetry && [error, onRetry]]
        .filter(Boolean).map(([message, retry], index) =>
          <div key={index} className="dt-message dt-error dt-message-action" role="alert">
            <span>{message}</span>
            <button type="button" className="dt-button" onClick={retry}>{words.retry}</button>
          </div>)}
      {exportError && <div className="dt-message dt-error" role="alert">{exportError}</div>}
      {importState.readError && <div className="dt-message dt-error" role="alert">{importState.readError}</div>}
      <ImportDialog state={importState} columns={columns} labels={words} />
      {printJob && <PrintFrame key={printJob.id} job={printJob} words={words} onDone={endPrint} />}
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
        filterReadOnly={filterReadOnly} filterOptions={optionsByField}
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
        scrollResetKey={JSON.stringify([search, filters, sort, pageIndex, pageSize])}
        refreshing={refreshing}
        labels={words} />}
      {layout === 'table' && <TableGrid classNames={classNames} {...{
        virtualEnabled, scrollRef, virtualHeight, fixedLayout, visibleColumns, widthFor,
        clampWidth, selectable, hasActions, loading, pageRows, renderedRows,
        topSpacer, bottomSpacer, measureElement, caption, colSpan, pageIds,
        selectedPageCount, togglePage, selected, selectedSet, changeSelection, words,
        sortable, sort, changeSort, resizableColumns, startResize, changeColumnWidth,
        pinClass, pinStyle, pinActions, actionsHeader, filters, changeFilter,
        filterOptions: optionsByField, filterReadOnly,
        loadingMessage, emptyMessage, getRowId, imageView, openImage, errorPrefix,
        editable, saveMode, drafts, saving, validation, saveErrors,
        fileVersions, updateEdit, setValue, photoUploads, saveRow, clearDraft, onSave, onCancel,
        saveLabel, cancelLabel, actionItems, legacyEditActions,
        refreshing, scrollToRow, footer, activeLocale,
        detail: hasDetail ? { render: renderDetail, canExpand, isOpen: detailOpen,
          toggle: expanded.toggle } : null,
        cellNavigation: cellNavigation ?? editable
      }} />}
      {showPagination && <TablePagination className={classNames.pagination} {...{ words, total, pageIndex, pageSize, maxPage, loading,
        changePage, previousLabel, nextLabel }} />}
      <ImagePreview entries={previewEntries} index={previewIndex} onMove={showPreviewAt}
        onClose={() => setImagePreview(null)} labels={words} />
    </div>
  );
}
