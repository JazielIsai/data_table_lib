import { useEffect, useRef, useState } from 'react';
import { loadColumnPreferences, normalizeColumnOrder, saveColumnPreferences } from './columnState.js';

export function columnDefaultsFor({ columns, defaultColumnOrder, defaultColumnVisibility, defaultColumnWidths }) {
  return {
    order: defaultColumnOrder ?? columns.map((column) => column.field),
    visibility: defaultColumnVisibility ?? {},
    widths: defaultColumnWidths ?? {}
  };
}

/** Column order, visibility, widths, resizing and pinning, stored by columnPreferencesKey. */
export function useColumnLayout({
  columns, columnDefaults, columnPreferencesKey, seed, fromView, imageView,
  controlledColumnOrder, onColumnOrderChange,
  controlledColumnVisibility, onColumnVisibilityChange,
  controlledColumnWidths, onColumnWidthsChange,
  resizableColumns, pinActions, selectable, detailToggle, hasActions, emitView
}) {
  const [storedColumns, setStoredColumns] = useState(() => {
    const saved = loadColumnPreferences(columnPreferencesKey, columnDefaults);
    return { ...saved,
      order: seed.columnOrder ?? saved.order,
      visibility: seed.columnVisibility ?? saved.visibility,
      widths: seed.columnWidths ?? saved.widths };
  });
  const localColumns = storedColumns.key === columnPreferencesKey
    ? storedColumns : loadColumnPreferences(columnPreferencesKey, columnDefaults);
  const [dragWidths, setDragWidths] = useState({});
  const resizeCleanup = useRef(null);

  useEffect(() => {
    if (storedColumns.key !== columnPreferencesKey) setStoredColumns(localColumns);
  }, [columnPreferencesKey, storedColumns.key]);
  useEffect(() => () => resizeCleanup.current?.(), []);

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
  const visibleColumns = orderedColumns.filter((column) => !column.hidden
    && columnVisibility[column.field] !== false
    && !(column.type === 'image' && imageView === 'hidden'));
  const orderReadOnly = controlledColumnOrder !== undefined && !onColumnOrderChange;
  const visibilityReadOnly = controlledColumnVisibility !== undefined && !onColumnVisibilityChange;
  const widthsReadOnly = controlledColumnWidths !== undefined && !onColumnWidthsChange;

  const widthFor = (column) => {
    const value = dragWidths[column.field] ?? columnWidths[column.field] ?? column.width;
    return Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : undefined;
  };
  const clampWidth = (column, value) => Math.max(column.minWidth ?? 80,
    Math.min(column.maxWidth ?? 800, Math.round(value)));
  const fixedLayout = resizableColumns || pinActions
    || visibleColumns.some((column) => column.pinned === 'left' || column.pinned === 'right');
  const pinStyle = (column) => {
    if (column.pinned === 'left') {
      const previous = visibleColumns.slice(0, visibleColumns.indexOf(column));
      return { left: (selectable ? 42 : 0) + (detailToggle ? 40 : 0) + previous.reduce((sum, item) => sum + (widthFor(item) ?? 160), 0) };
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
  const changeColumnWidth = (field, width) => commitColumns({ widths: { ...columnWidths, [field]: width } });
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
    commitColumns({ order: next });
  };
  const toggleColumn = (field, visible) => {
    if (columnByField.get(field)?.hideable === false
      || (!visible && preferenceVisibleFields.length <= 1)) return;
    commitColumns({ visibility: { ...columnVisibility, [field]: visible } });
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

  return { columnOrder, columnVisibility, columnWidths, columnByField, customizableColumns,
    preferenceVisibleFields, visibleColumns, orderReadOnly, visibilityReadOnly, widthsReadOnly,
    widthFor, clampWidth, fixedLayout, pinStyle, pinClass, commitColumns, changeColumnWidth,
    startResize, moveColumn, toggleColumn, resetColumns };
}
