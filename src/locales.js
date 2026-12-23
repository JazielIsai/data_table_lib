export const localeLabels = {
  es: {
    actionsHeader: 'Acciones', emptyMessage: 'No hay datos', loadingMessage: 'Cargando…',
    searchPlaceholder: 'Buscar…', previous: 'Anterior', next: 'Siguiente',
    save: 'Guardar', cancel: 'Cancelar', yes: 'Sí', no: 'No', saveError: 'No se pudo guardar',
    imageFallback: 'Sin foto', imageAlt: (name) => `Foto de ${name}`,
    range: (first, last, total) => `${first}–${last} de ${total}`,
    search: 'Buscar en la tabla', filter: (header) => `Filtrar ${header}`,
    filterPlaceholder: 'Filtrar…', selectPage: 'Seleccionar página',
    filterMin: 'Mín.', filterMax: 'Máx.', filterFrom: 'Desde', filterTo: 'Hasta', filterAll: 'Todos',
    filterSelected: (count) => `${count} ${count === 1 ? 'seleccionada' : 'seleccionadas'}`,
    clearFilter: (header) => `Limpiar filtro de ${header}`,
    selectRow: (id) => `Seleccionar fila ${id}`,
    rowsPerPage: 'Filas por página', selectOption: 'Selecciona una opción',
    imageView: 'Vista de fotos', imageAvatar: 'Avatares',
    imageThumbnail: 'Miniaturas', imageLarge: 'Grandes', imageHidden: 'Ocultar fotos',
    imageOpen: (alt) => `Ampliar ${alt}`, imagePreview: 'Vista ampliada de la foto',
    imagePrevious: 'Anterior foto', imageNext: 'Siguiente foto', imageClose: 'Cerrar foto',
    imageCounter: (current, total) => `${current} de ${total}`,
    retry: 'Reintentar', loadError: 'No se pudieron cargar los datos',
    cellNavigationHint: (saveMode) => 'Usa las flechas para moverte entre celdas.'
      + (saveMode ? ' Control o Comando más Enter guarda la fila; Escape descarta sus cambios.' : ''),
    columns: 'Columnas', resetColumns: 'Restablecer',
    moveColumnUp: (header) => `Mover ${header} a la izquierda`,
    moveColumnDown: (header) => `Mover ${header} a la derecha`,
    layout: 'Presentación', layoutTable: 'Tabla', layoutGallery: 'Galería',
    gallery: 'Galería de fotos', gallerySort: 'Ordenar por', galleryNoSort: 'Sin ordenar',
    galleryAscending: 'Orden ascendente', galleryDescending: 'Orden descendente',
    selectedCount: (count) => `${count} ${count === 1 ? 'seleccionado' : 'seleccionados'}`,
    bulkActions: 'Acciones de selección', clearSelection: 'Limpiar selección',
    exportCsv: 'Exportar CSV', exportXlsx: 'Exportar Excel', exportPrint: 'Imprimir / PDF',
    uploadAdd: 'Subir foto', uploadChange: 'Cambiar foto', uploadRemove: 'Quitar foto',
    uploadCancel: 'Cancelar', uploadDismiss: 'Cerrar aviso', uploadWaiting: 'Subiendo foto…',
    uploading: (label) => `Subiendo ${label}…`, uploadProgress: (label, percent) => `Subiendo ${label}: ${percent} %`,
    uploadPreview: (label) => `Vista previa de ${label}`, uploadFailed: 'No se pudo subir la foto.',
    uploadWrongType: 'Ese archivo no es una imagen admitida.', uploadTooLarge: (size) => `La foto supera ${size}.`,
    totalLabel: (count) => `Total · ${count} ${count === 1 ? 'fila' : 'filas'}`,
    detailColumn: 'Detalle', expandRow: (id) => `Mostrar detalle de la fila ${id}`,
    collapseRow: (id) => `Ocultar detalle de la fila ${id}`,
    printSummary: (count, date) => `${count} ${count === 1 ? 'fila' : 'filas'} · ${date}`, exportingCsv: 'Exportando…',
    importRows: 'Importar', importTitle: 'Importar filas', importColumns: 'Columnas del archivo',
    importSkip: 'No importar', importColumn: (number) => `Columna ${number}`, importLine: 'Fila',
    importErrors: 'Errores', importYes: 'Sí', importNo: 'No', importChecking: 'Revisando filas…',
    importSummary: (valid, invalid) => `${valid} ${valid === 1 ? 'fila válida' : 'filas válidas'}`
      + (invalid ? ` · ${invalid} con errores` : ''),
    importConfirm: (count, skipped) => `Agregar ${count} ${count === 1 ? 'fila' : 'filas'}`
      + (skipped ? ` (${skipped === 1 ? 'se omite' : 'se omiten'} ${skipped} con errores)` : ''),
    importMore: (count) => `Y ${count} ${count === 1 ? 'fila más' : 'filas más'} sin errores.`,
    importing: 'Importando…', importCancel: 'Cancelar', importClose: 'Cerrar importación',
    importEmpty: 'El archivo no tiene filas para importar.',
    importTooLarge: (size) => `El archivo supera ${size}.`,
    importUnsupported: 'Formato no admitido. Usa CSV o Excel (.xlsx).',
    importReadError: 'No se pudo leer el archivo.', importFailed: 'No se pudo importar.',
    importInvalidNumber: 'No es un número', importInvalidDate: 'Fecha no válida',
    importInvalidOption: 'Opción no válida', importInvalidBoolean: 'Usa sí o no',
    exportError: 'No se pudo exportar',
    resizeColumn: (header) => `Cambiar ancho de ${header}`,
    views: 'Vistas', savedViews: 'Vistas guardadas',
    noSavedViews: 'Aún no hay vistas guardadas', viewName: 'Nombre de la vista',
    saveView: 'Guardar vista', applyView: (name) => `Aplicar ${name}`,
    deleteView: (name) => `Eliminar ${name}`,
    copyViewLink: 'Copiar enlace', viewLinkCopied: 'Enlace copiado',
    viewLinkManual: 'Copia este enlace'
  },
  en: {
    actionsHeader: 'Actions', emptyMessage: 'No data', loadingMessage: 'Loading…',
    searchPlaceholder: 'Search…', previous: 'Previous', next: 'Next',
    save: 'Save', cancel: 'Cancel', yes: 'Yes', no: 'No', saveError: 'Could not save',
    imageFallback: 'No photo', imageAlt: (name) => `Photo of ${name}`,
    range: (first, last, total) => `${first}–${last} of ${total}`,
    search: 'Search table', filter: (header) => `Filter ${header}`,
    filterPlaceholder: 'Filter…', selectPage: 'Select page',
    filterMin: 'Min', filterMax: 'Max', filterFrom: 'From', filterTo: 'To', filterAll: 'All',
    filterSelected: (count) => `${count} selected`,
    clearFilter: (header) => `Clear ${header} filter`,
    selectRow: (id) => `Select row ${id}`,
    rowsPerPage: 'Rows per page', selectOption: 'Choose an option',
    imageView: 'Photo view', imageAvatar: 'Avatars',
    imageThumbnail: 'Thumbnails', imageLarge: 'Large', imageHidden: 'Hide photos',
    imageOpen: (alt) => `Enlarge ${alt}`, imagePreview: 'Enlarged photo',
    imagePrevious: 'Previous photo', imageNext: 'Next photo', imageClose: 'Close photo',
    imageCounter: (current, total) => `${current} of ${total}`,
    retry: 'Retry', loadError: 'The data could not be loaded',
    cellNavigationHint: (saveMode) => 'Use the arrow keys to move between cells.'
      + (saveMode ? ' Control or Command plus Enter saves the row; Escape discards its changes.' : ''),
    columns: 'Columns', resetColumns: 'Reset',
    moveColumnUp: (header) => `Move ${header} left`,
    moveColumnDown: (header) => `Move ${header} right`,
    layout: 'Layout', layoutTable: 'Table', layoutGallery: 'Gallery',
    gallery: 'Photo gallery', gallerySort: 'Sort by', galleryNoSort: 'No sorting',
    galleryAscending: 'Ascending order', galleryDescending: 'Descending order',
    selectedCount: (count) => `${count} selected`,
    bulkActions: 'Selection actions', clearSelection: 'Clear selection',
    exportCsv: 'Export CSV', exportXlsx: 'Export Excel', exportPrint: 'Print / PDF',
    uploadAdd: 'Upload photo', uploadChange: 'Change photo', uploadRemove: 'Remove photo',
    uploadCancel: 'Cancel', uploadDismiss: 'Dismiss', uploadWaiting: 'Uploading photo…',
    uploading: (label) => `Uploading ${label}…`, uploadProgress: (label, percent) => `Uploading ${label}: ${percent}%`,
    uploadPreview: (label) => `Preview of ${label}`, uploadFailed: 'Could not upload the photo.',
    uploadWrongType: 'That file is not a supported image.', uploadTooLarge: (size) => `The photo is larger than ${size}.`,
    totalLabel: (count) => `Total · ${count} ${count === 1 ? 'row' : 'rows'}`,
    detailColumn: 'Details', expandRow: (id) => `Show details of row ${id}`,
    collapseRow: (id) => `Hide details of row ${id}`,
    printSummary: (count, date) => `${count} ${count === 1 ? 'row' : 'rows'} · ${date}`, exportingCsv: 'Exporting…',
    importRows: 'Import', importTitle: 'Import rows', importColumns: 'File columns',
    importSkip: 'Do not import', importColumn: (number) => `Column ${number}`, importLine: 'Row',
    importErrors: 'Errors', importYes: 'Yes', importNo: 'No', importChecking: 'Checking rows…',
    importSummary: (valid, invalid) => `${valid} valid ${valid === 1 ? 'row' : 'rows'}`
      + (invalid ? ` · ${invalid} with errors` : ''),
    importConfirm: (count, skipped) => `Add ${count} ${count === 1 ? 'row' : 'rows'}`
      + (skipped ? ` (skipping ${skipped} with errors)` : ''),
    importMore: (count) => `And ${count} more ${count === 1 ? 'row' : 'rows'} without errors.`,
    importing: 'Importing…', importCancel: 'Cancel', importClose: 'Close import',
    importEmpty: 'The file has no rows to import.',
    importTooLarge: (size) => `The file is larger than ${size}.`,
    importUnsupported: 'Unsupported format. Use CSV or Excel (.xlsx).',
    importReadError: 'Could not read the file.', importFailed: 'Could not import.',
    importInvalidNumber: 'Not a number', importInvalidDate: 'Invalid date',
    importInvalidOption: 'Invalid option', importInvalidBoolean: 'Use yes or no',
    exportError: 'Could not export',
    resizeColumn: (header) => `Resize ${header}`,
    views: 'Views', savedViews: 'Saved views',
    noSavedViews: 'No saved views yet', viewName: 'View name',
    saveView: 'Save view', applyView: (name) => `Apply ${name}`,
    deleteView: (name) => `Delete ${name}`,
    copyViewLink: 'Copy link', viewLinkCopied: 'Link copied',
    viewLinkManual: 'Copy this link'
  }
};

/** A language tag Intl accepts, or English: a bad code must not break sorting or printing. */
function languageTag(code) {
  try {
    return Intl.getCanonicalLocales(code)[0] ?? 'en';
  } catch {
    return 'en';
  }
}

/**
 * The language code and texts for the locale prop: 'es', 'en' or { code, labels }.
 * Texts missing from a locale object show in English.
 */
export function resolveLocale(locale) {
  if (locale && typeof locale === 'object') {
    const given = Object.entries(locale.labels ?? {}).filter(([, text]) => text !== undefined);
    return { code: languageTag(locale.code), words: { ...localeLabels.en, ...Object.fromEntries(given) } };
  }
  const code = locale === 'en' ? 'en' : 'es';
  return { code, words: localeLabels[code] };
}
