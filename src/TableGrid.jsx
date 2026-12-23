import { Fragment } from 'react';
import { FilterControl } from './FilterControl.jsx';
import { filterKind } from './filterValues.js';
import { joinClasses, slotClass } from './classNames.js';
import { ActionIcon } from './ActionIcon.jsx';
import { ActionButton, SelectionHeader, cellContent } from './cells.jsx';
import { handleCellKey } from './cellNavigation.js';
import { useScrollStop } from './useScrollStop.js';
import { formatTotal } from './totals.js';

/** The table layout: headers, filters, rows (virtualized or not) and inline editing. */
export function TableGrid({
  virtualEnabled, scrollRef, virtualHeight, fixedLayout, visibleColumns, widthFor, clampWidth,
  selectable, hasActions, loading, pageRows, renderedRows, topSpacer, bottomSpacer, measureElement,
  caption, colSpan, pageIds, selectedPageCount, togglePage, selected, selectedSet, changeSelection,
  words, sortable, sort, changeSort, resizableColumns, startResize, changeColumnWidth,
  pinClass, pinStyle, pinActions, actionsHeader, filters, changeFilter,
  filterOptions = {}, filterReadOnly = false,
  loadingMessage, emptyMessage, getRowId, imageView, openImage, errorPrefix,
  editable, saveMode, drafts, saving, validation, saveErrors, fileVersions, updateEdit, setValue, photoUploads,
  saveRow, clearDraft, onSave, onCancel, saveLabel, cancelLabel, actionItems, legacyEditActions,
  refreshing = false, cellNavigation = false, scrollToRow, footer, activeLocale, detail, classNames = {}
}) {
  // The arrow column sits after the selection; pinned with it when columns are pinned.
  const toggleCell = (content, Tag = 'td', props = {}) => detail && <Tag {...props}
    className={joinClasses('dt-expand-cell', fixedLayout && 'dt-pinned-left', props.className)}
    style={fixedLayout ? { left: selectable ? 42 : 0 } : undefined}>{content}</Tag>;
  const hintId = cellNavigation ? `${errorPrefix}-cell-keys` : undefined;
  const scrollStop = useScrollStop(scrollRef);
  const captionId = scrollStop && caption ? `${errorPrefix}-caption` : undefined;
  return (
    <div className={`dt-scroll ${virtualEnabled ? 'dt-scroll-virtual' : ''}`}
      ref={scrollRef} tabIndex={virtualEnabled || scrollStop ? 0 : undefined}
      role={captionId && 'group'} aria-labelledby={captionId}
      style={virtualEnabled ? { maxHeight: virtualHeight } : undefined}>
      {hintId && <span className="dt-visually-hidden" id={hintId}>
        {words.cellNavigationHint(saveMode)}</span>}
      <table className={joinClasses('dt-table', fixedLayout && 'dt-table-resizable', virtualEnabled && 'dt-table-virtual', classNames.table)}
        style={fixedLayout ? { width: visibleColumns.reduce((sum, column) =>
          sum + (widthFor(column) ?? 160), (selectable ? 42 : 0) + (detail ? 40 : 0) + (hasActions ? 160 : 0)),
          minWidth: 0 } : undefined}
        aria-busy={loading || refreshing} aria-rowcount={virtualEnabled ? pageRows.length + 1 + (footer ? 1 : 0) : undefined}
        aria-describedby={hintId}>
        {caption && <caption id={captionId}>{caption}</caption>}
        {fixedLayout && <colgroup>
          {selectable && <col style={{ width: 42 }} />}
          {detail && <col style={{ width: 40 }} />}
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
            {toggleCell(<span className="dt-visually-hidden">{words.detailColumn}</span>, 'th', { scope: 'col' })}
            {visibleColumns.map((column) => {
              const canSort = (sortable || column.sortable) && column.sortable !== false;
              const direction = sort?.field === column.field ? sort.direction : null;
              return <th scope="col" key={column.field}
                className={joinClasses(resizableColumns && 'dt-resizable-heading', pinClass(column), slotClass(classNames.headerCell, column))}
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
          {visibleColumns.some((column) => filterKind(column) !== null) && <tr className="dt-filter-row">
            {selectable && <th role="presentation" className={fixedLayout ? 'dt-pinned-left' : undefined}
              style={fixedLayout ? { left: 0 } : undefined} />}
            {toggleCell(null, 'th', { role: 'presentation' })}
            {visibleColumns.map((column) => <th role="presentation" key={column.field}
              className={pinClass(column)} style={pinStyle(column)}>
              {filterKind(column) !== null && filterKind(column) !== 'text' && <FilterControl
                kind={filterKind(column)} header={column.headerName ?? column.field}
                value={filters[column.field]} options={filterOptions[column.field]}
                disabled={filterReadOnly} words={words}
                onChange={(value) => changeFilter(column.field, value)} />}
              {filterKind(column) === 'text' && <input className="dt-control" type="search"
                aria-label={words.filter(column.headerName ?? column.field)}
                value={filters[column.field] ?? ''} placeholder={words.filterPlaceholder}
                onChange={(event) => changeFilter(column.field, event.target.value)} />}
            </th>)}
            {hasActions && <th role="presentation" className={pinActions ? 'dt-pinned-right' : undefined}
              style={pinActions ? { right: 0 } : undefined} />}
          </tr>}
        </thead>
        <tbody onKeyDown={cellNavigation ? (event) => handleCellKey(event, {
          rowCount: pageRows.length, saveMode, scrollToRow: virtualEnabled ? scrollToRow : undefined
        }) : undefined}>
          {virtualEnabled && topSpacer > 0 && <tr aria-hidden="true" className="dt-virtual-spacer">
            <td colSpan={Math.max(colSpan, 1)} style={{ height: topSpacer }} /></tr>}
          {loading ? <tr><td className="dt-empty" colSpan={Math.max(colSpan, 1)}
            role="status">{loadingMessage}</td></tr>
            : pageRows.length === 0 ? <tr><td className="dt-empty"
              colSpan={Math.max(colSpan, 1)}>{emptyMessage}</td></tr>
            : renderedRows.map(({ kind, row: originalRow, index: rowIndex, item }) => {
              const id = getRowId(originalRow, rowIndex);
              const key = String(id);
              const detailId = `${errorPrefix}-detail-${key}`;
              const detailRow = (virtualItem) => <tr key={`${key}:detail`} data-index={virtualItem?.index}
                ref={virtualItem ? measureElement : undefined}
                className={joinClasses('dt-detail-row', slotClass(classNames.detailRow, originalRow, rowIndex))}>
                <td id={detailId} colSpan={Math.max(colSpan, 1)}>
                  <div className="dt-detail">{detail.render(originalRow, rowIndex)}</div>
                </td>
              </tr>;
              if (kind === 'detail') return detailRow(item);
              const row = saveMode ? drafts[key] ?? originalRow : originalRow;
              const disabled = Boolean(saving[key]);
              const open = Boolean(detail) && detail.isOpen(originalRow, key);
              return <Fragment key={id}><tr data-index={item?.index} className={slotClass(classNames.row, originalRow, rowIndex) || undefined}
                ref={item ? measureElement : undefined}
                aria-rowindex={item ? rowIndex + 2 : undefined}
                aria-selected={selectable ? selectedSet.has(key) : undefined}>
                {selectable && <td className={`dt-selection ${fixedLayout ? 'dt-pinned-left' : ''}`}
                  style={fixedLayout ? { left: 0 } : undefined}
                  data-dt-row={cellNavigation ? rowIndex : undefined} data-dt-col={cellNavigation ? 0 : undefined}>
                  <input type="checkbox" checked={selectedSet.has(key)}
                    aria-label={words.selectRow(id)}
                    onChange={() => changeSelection(selectedSet.has(key)
                      ? selected.filter((item) => String(item) !== key)
                      : [...selected, id])} />
                </td>}
                {toggleCell((!detail?.canExpand || detail.canExpand(originalRow)) &&
                  <button type="button" className="dt-expand" aria-expanded={open}
                    aria-controls={open ? detailId : undefined}
                    aria-label={open ? words.collapseRow(id) : words.expandRow(id)}
                    onClick={() => detail.toggle(id)}>
                    <span aria-hidden="true">›</span>
                  </button>, 'td', cellNavigation ? { 'data-dt-row': rowIndex, 'data-dt-col': -1 } : {})}
                {visibleColumns.map((column, columnIndex) => {
                  const fieldError = validation[key]?.[column.field];
                  const errorId = `${errorPrefix}-${key}-${column.field}`;
                  return <td key={column.field} data-label={column.headerName ?? column.field}
                    className={joinClasses(pinClass(column), slotClass(classNames.cell, originalRow, column))}
                    style={pinStyle(column)}
                    data-dt-row={cellNavigation ? rowIndex : undefined}
                    data-dt-col={cellNavigation ? columnIndex + 1 : undefined}>
                    {cellContent({ row, column, rowIndex, rowId: id, imageView, imageOpenLabel: words.imageOpen,
                      onImageOpen: (value, currentRow, imageColumn) => {
                        openImage(value, currentRow, imageColumn, id);
                      }, editable, saveMode, error: fieldError,
                      errorId, disabled, fileVersion: fileVersions[key] ?? 0,
                      selectOptionLabel: words.selectOption, words,
                      onEdit: (event) => updateEdit(event, originalRow, column, id),
                      photoUpload: column.type === 'image' && column.upload && photoUploads ? {
                        state: photoUploads.stateOf(id, column),
                        start: (file) => photoUploads.start(file, { row: originalRow, column, id }),
                        cancel: () => photoUploads.cancel(id, column),
                        retry: () => photoUploads.retry(id, column),
                        dismiss: () => photoUploads.dismiss(id, column),
                        remove: () => setValue(originalRow, column, id, null)
                      } : undefined })}
                    {fieldError && <span className="dt-field-error" id={errorId}>{fieldError}</span>}
                  </td>;
                })}
                {hasActions && <td data-label={actionsHeader}
                  data-dt-row={cellNavigation ? rowIndex : undefined}
                  data-dt-col={cellNavigation ? visibleColumns.length + 1 : undefined}
                  className={pinActions ? 'dt-pinned-right' : undefined}
                  style={pinActions ? { right: 0 } : undefined}>
                  <div className="dt-actions">
                    {actionItems.map((action, index) => <ActionButton key={action.id ?? index}
                      action={action} disabled={disabled}
                      onClick={(event) => legacyEditActions
                        ? action.onClick?.(event, originalRow)
                        : action.onClick?.(originalRow, event)} />)}
                    {saveMode && drafts[key] && <>
                      <button type="button" className="dt-button dt-primary" data-dt-action="save"
                        disabled={disabled || !onSave || Boolean(photoUploads?.pending(id))}
                        onClick={() => saveRow(id, originalRow)}>
                        <ActionIcon name="check" />
                        {disabled ? loadingMessage : photoUploads?.pending(id) ? words.uploadWaiting : saveLabel}
                      </button>
                      <button type="button" className="dt-button" disabled={disabled} data-dt-action="cancel"
                        onClick={() => { photoUploads?.cancelRow(id); clearDraft(key); onCancel?.(originalRow); }}>
                        <ActionIcon name="close" />
                        {cancelLabel}
                      </button>
                    </>}
                  </div>
                  {saveErrors[key] && <span className="dt-field-error" role="alert">{saveErrors[key]}</span>}
                </td>}
              </tr>
              {open && !item && detailRow(null)}</Fragment>;
            })}
          {virtualEnabled && bottomSpacer > 0 && <tr aria-hidden="true" className="dt-virtual-spacer">
            <td colSpan={Math.max(colSpan, 1)} style={{ height: bottomSpacer }} /></tr>}
        </tbody>
        {footer && <TotalsFooter {...{ footer, visibleColumns, selectable, detail, hasActions, fixedLayout,
          pinClass, pinStyle, pinActions, activeLocale, className: classNames.footer }} />}
      </table>
    </div>
  );
}

/** One row of totals, sticky at the bottom; columns line up with the body, pinned ones included. */
function TotalsFooter({ footer, visibleColumns, selectable, detail, hasActions, fixedLayout, pinClass, pinStyle,
  pinActions, activeLocale, className }) {
  const { values, label } = footer;
  const isTotal = (column) => Boolean(column.total) || Object.hasOwn(values, column.field);
  const labelIndex = visibleColumns.findIndex((column) => !isTotal(column));
  return <tfoot className={joinClasses('dt-footer', className)}
    aria-label={labelIndex === -1 && typeof label === 'string' ? label : undefined}>
    <tr>
      {selectable && <td className={fixedLayout ? 'dt-pinned-left' : undefined}
        style={fixedLayout ? { left: 0 } : undefined} />}
      {detail && <td className={fixedLayout ? 'dt-pinned-left' : undefined}
        style={fixedLayout ? { left: selectable ? 42 : 0 } : undefined} />}
      {visibleColumns.map((column, index) => <td key={column.field}
        className={joinClasses(isTotal(column) && 'dt-total', pinClass(column))} style={pinStyle(column)}>
        {isTotal(column) ? formatTotal(values[column.field], column, activeLocale)
          : index === labelIndex ? label : null}
      </td>)}
      {hasActions && <td className={pinActions ? 'dt-pinned-right' : undefined}
        style={pinActions ? { right: 0 } : undefined} />}
    </tr>
  </tfoot>;
}
