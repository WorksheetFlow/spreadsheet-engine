import { EngineError } from '../errors/engine-error.js';
import type { CellAddress, RangeAddress } from '../types/public.js';

export const MAX_ROWS = 1_048_576;
export const MAX_COLUMNS = 16_384;

export interface CellPosition {
  readonly row: number;
  readonly column: number;
}

export function parseCellAddress(address: CellAddress): CellPosition {
  const match = typeof address === 'string' && /^([A-Za-z]{1,3})([1-9][0-9]{0,6})$/.exec(address);
  const columnLabel = match && match[1];
  const rowLabel = match && match[2];
  if (!columnLabel || !rowLabel) {
    throw new EngineError('INVALID_ADDRESS', 'Expected an A1-style cell address.');
  }

  let column = 0;
  for (const letter of columnLabel.toUpperCase()) {
    column = column * 26 + letter.charCodeAt(0) - 64;
  }
  const row = Number(rowLabel);
  if (row > MAX_ROWS || column > MAX_COLUMNS) {
    throw new EngineError('INVALID_ADDRESS', 'Cell address is outside A1:XFD1048576.');
  }
  return { row: row - 1, column: column - 1 };
}

export function formatCellAddress(row: number, column: number): CellAddress {
  let label = '';
  for (let index = column + 1; index > 0; index = Math.floor((index - 1) / 26)) {
    label = String.fromCharCode(65 + ((index - 1) % 26)) + label;
  }
  return `${label}${row + 1}`;
}

export function parseRangeAddress(range: RangeAddress): { start: CellPosition; end: CellPosition } {
  if (typeof range !== 'string') {
    throw new EngineError('INVALID_RANGE', 'Expected an A1-style range.');
  }
  const [first, last, extra] = range.split(':', 3);
  if (!first || last === '' || extra !== undefined) {
    throw new EngineError('INVALID_RANGE', 'Expected a cell address or an inclusive A1:B2 range.');
  }
  const start = parseCellAddress(first);
  const end = last === undefined ? start : parseCellAddress(last);
  if (start.row > end.row || start.column > end.column) {
    throw new EngineError('INVALID_RANGE', 'Range must run from top-left to bottom-right.');
  }
  return { start, end };
}
