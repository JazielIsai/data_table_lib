// Columns that hold actions or files have nothing to import.
const NOT_IMPORTED = new Set(['button', 'file']);

export const importableColumns = (columns) => columns.filter((column) =>
  column.field != null && !NOT_IMPORTED.has(column.type));
