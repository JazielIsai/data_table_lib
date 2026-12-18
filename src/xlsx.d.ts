import type { TableColumn, TableRow } from './index';

/**
 * An Excel file with one sheet: a bold, frozen header row and one row per item. Numbers,
 * booleans, Date values and date columns keep their type; everything else is text.
 */
export function toXlsx<Row extends TableRow>(rows: Row[], columns: TableColumn<Row>[],
  options?: { sheetName?: string }): Blob;
