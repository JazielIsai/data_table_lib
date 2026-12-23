import type { TableColumn, TableRow } from './index';

/**
 * An Excel file with one sheet: a bold, frozen header row and one row per item. Numbers,
 * booleans, Date values and date columns keep their type; everything else is text.
 */
export function toXlsx<Row extends TableRow>(rows: Row[], columns: TableColumn<Row>[],
  options?: {
    sheetName?: string;
    /** A bold last row of totals by field: numbers stay numbers, anything else is text. */
    totalsRow?: Record<string, unknown>;
    /** Goes in the first column without a total. */
    totalLabel?: string;
  }): Blob;

/**
 * Reads the first sheet of an .xlsx file: text, numbers, booleans and Date values for cells
 * formatted as dates; empty cells are null. Needs DecompressionStream for compressed files.
 */
export function fromXlsx(file: Blob | ArrayBuffer): Promise<Array<Array<string | number | boolean | Date | null>>>;
