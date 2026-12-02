import { assertCellValue } from '../cell/value.js';
import type { StoredCellValue } from '../cell/value.js';
import { EngineError } from '../errors/engine-error.js';
import { formatCellAddress, MAX_COLUMNS, MAX_ROWS, parseRangeAddress } from '../range/address.js';
import type { CellPosition } from '../range/address.js';
import type {
  CellSnapshot,
  CellValue,
  CreateWorkbookInput,
  RangeAddress,
  WorksheetId,
  WorksheetSnapshot,
} from '../types/public.js';

const MAX_READ_CELLS = 1_000_000;

type Row = Map<number, StoredCellValue>;

export interface Worksheet {
  readonly id: WorksheetId;
  readonly name: string;
  rowCount: number;
  columnCount: number;
  rows: Map<number, Row>;
}

export function createWorksheet(id: WorksheetId, input: CreateWorkbookInput): Worksheet {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new EngineError('INVALID_INPUT', 'Expected workbook creation options.');
  }
  const { worksheetName = 'Sheet1', rows = [] } = input;
  if (typeof worksheetName !== 'string' || worksheetName.trim() === '') {
    throw new EngineError('INVALID_INPUT', 'Worksheet name must not be blank.');
  }
  if (!Array.isArray(rows) || rows.length > MAX_ROWS) {
    throw new EngineError('INVALID_INPUT', `Expected an array of up to ${MAX_ROWS} rows.`);
  }

  const worksheet: Worksheet = {
    id,
    name: worksheetName,
    rowCount: rows.length,
    columnCount: 0,
    rows: new Map(),
  };
  for (const [rowIndex, row] of rows.entries()) {
    if (!Array.isArray(row) || row.length > MAX_COLUMNS) {
      throw new EngineError('INVALID_INPUT', `Expected a row with up to ${MAX_COLUMNS} cells.`);
    }
    worksheet.columnCount = Math.max(worksheet.columnCount, row.length);
    const cells: Row = new Map();
    for (const [columnIndex, value] of row.entries()) {
      assertCellValue(value);
      if (value !== null) cells.set(columnIndex, value);
    }
    if (cells.size > 0) worksheet.rows.set(rowIndex, cells);
  }
  return worksheet;
}

export function getCellValue(worksheet: Worksheet, { row, column }: CellPosition): CellValue {
  return worksheet.rows.get(row)?.get(column) ?? null;
}

export function readRange(
  worksheet: Worksheet,
  range: RangeAddress | undefined,
): readonly (readonly CellValue[])[] {
  const { start, end } =
    range === undefined
      ? {
          start: { row: 0, column: 0 },
          end: { row: worksheet.rowCount - 1, column: worksheet.columnCount - 1 },
        }
      : parseRangeAddress(range);
  const rowCount = end.row - start.row + 1;
  const columnCount = end.column - start.column + 1;
  if (rowCount * Math.max(1, columnCount) > MAX_READ_CELLS) {
    throw new EngineError('READ_LIMIT_EXCEEDED', 'Read a smaller range of up to 1,000,000 cells.');
  }

  const values = Array.from({ length: rowCount }, (_, rowOffset) => {
    const row = worksheet.rows.get(start.row + rowOffset);
    return Object.freeze(
      Array.from({ length: columnCount }, (_, offset) => row?.get(start.column + offset) ?? null),
    );
  });
  return Object.freeze(values);
}

export function setCellValue(
  worksheet: Worksheet,
  { row, column }: CellPosition,
  value: CellValue,
): boolean {
  const cells = worksheet.rows.get(row);
  if (Object.is(cells?.get(column) ?? null, value)) return false;

  if (value === null) {
    cells?.delete(column);
    if (cells?.size === 0) worksheet.rows.delete(row);
  } else {
    const updated: Row = cells ?? new Map();
    updated.set(column, value);
    worksheet.rows.set(row, updated);
    worksheet.rowCount = Math.max(worksheet.rowCount, row + 1);
    worksheet.columnCount = Math.max(worksheet.columnCount, column + 1);
  }
  return true;
}

function entriesByIndex<Value>(entries: Map<number, Value>): [number, Value][] {
  return [...entries].sort(([left], [right]) => left - right);
}

function hasNonBlankCell(row: Row): boolean {
  for (const value of row.values()) {
    if (value !== '') return true;
  }
  return false;
}

export function removeEmptyRows(worksheet: Worksheet, preserveLeadingRows: number): number {
  const prefixLength = Math.min(preserveLeadingRows, worksheet.rowCount);
  let rowCount = prefixLength;
  const rows = new Map<number, Row>();
  for (const [rowIndex, row] of entriesByIndex(worksheet.rows)) {
    if (rowIndex < prefixLength) {
      rows.set(rowIndex, row);
    } else if (hasNonBlankCell(row)) {
      rows.set(rowCount, row);
      rowCount += 1;
    }
  }

  const removedRows = worksheet.rowCount - rowCount;
  if (removedRows > 0) {
    worksheet.rows = rows;
    worksheet.rowCount = rowCount;
  }
  return removedRows;
}

export function snapshotWorksheet(worksheet: Worksheet): WorksheetSnapshot {
  const cells: CellSnapshot[] = [];
  for (const [rowIndex, row] of entriesByIndex(worksheet.rows)) {
    for (const [columnIndex, value] of entriesByIndex(row)) {
      cells.push(
        Object.freeze({
          address: formatCellAddress(rowIndex, columnIndex),
          content: Object.freeze({ kind: 'value', value }),
        }),
      );
    }
  }
  return Object.freeze({
    id: worksheet.id,
    name: worksheet.name,
    rowCount: worksheet.rowCount,
    columnCount: worksheet.columnCount,
    cells: Object.freeze(cells),
  });
}
