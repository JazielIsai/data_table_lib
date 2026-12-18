import { useRef } from 'react';
import { ActionIcon } from './ActionIcon.jsx';
import { joinClasses } from './classNames.js';
import { ColumnControls } from './ColumnControls.jsx';
import { ViewMenu } from './ViewMenu.jsx';
import { normalizeView, upsertSavedView, viewsEqual } from './viewState.js';

/** Search, layout, image size, columns, views and export controls above the table. */
export function TableToolbar({
  toolbarClassName,
  words, searchPlaceholder, search, changeSearch, showSearch, showLayoutControl, layout,
  controlledLayout, onLayoutChange, changeLayout, showImageViewControl, imageView,
  controlledImageView, onImageViewChange, changeImageView, showColumnControl, customizableColumns,
  preferenceVisibleFields, moveColumn, toggleColumn, resetColumns, orderReadOnly,
  visibilityReadOnly, showViewMenu, savedViews, currentView, columns, viewOptions, viewsKey,
  linksEnabled, updateSavedViews, applyView, copyViewLink, showExport, exportCsv, loading,
  exporting, csvExport, selected, importState
}) {
  const fileRef = useRef(null);
  return (
<div className={joinClasses('dt-toolbar', toolbarClassName)}>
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
      {importState?.enabled && <>
        <button type="button" className="dt-button" disabled={loading || importState.busy}
          onClick={() => fileRef.current?.click()}>
          <ActionIcon name="upload" />{words.importRows}
        </button>
        <input ref={fileRef} type="file" hidden tabIndex={-1} aria-hidden="true"
          accept={importState.formats.map((format) => format === 'csv' ? '.csv,text/csv'
            : '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').join(',')}
          onChange={(event) => { importState.openFile(event.target.files?.[0]); event.target.value = ''; }} />
      </>}
      {showExport && (csvExport.formats?.length ? csvExport.formats : ['csv']).map((format) =>
        <button key={format} type="button" className="dt-button" onClick={() => exportCsv(format)}
          disabled={loading || Boolean(exporting) || (csvExport.scope === 'selected' && selected.length === 0)}>
          <ActionIcon name={format === 'print' ? 'print' : 'download'} />
          {exporting === format ? words.exportingCsv : format === 'xlsx' ? words.exportXlsx
            : format === 'print' ? words.exportPrint : words.exportCsv}
        </button>)}
    </div>
  );
}
