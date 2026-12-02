import { assertCellValue } from '../cell/value.js';
import { EngineError } from '../errors/engine-error.js';
import { parseCellAddress } from '../range/address.js';
import type { EngineOperation, OperationResult } from '../types/public.js';
import { getWorksheet, snapshotWorkbook } from '../workbook/workbook.js';
import type { Workbook } from '../workbook/workbook.js';
import { removeEmptyRows, setCellValue } from '../worksheet/worksheet.js';

export function executeOperation(workbook: Workbook, operation: EngineOperation): OperationResult {
  switch (operation?.kind) {
    case 'setCellValue': {
      const worksheet = getWorksheet(workbook, operation.worksheetId);
      const position = parseCellAddress(operation.address);
      assertCellValue(operation.value);
      if (setCellValue(worksheet, position, operation.value)) workbook.revision += 1;
      return Object.freeze({ kind: operation.kind, snapshot: snapshotWorkbook(workbook) });
    }
    case 'removeEmptyRows': {
      const worksheet = getWorksheet(workbook, operation.worksheetId);
      const { preserveLeadingRows = 0 } = operation;
      if (!Number.isSafeInteger(preserveLeadingRows) || preserveLeadingRows < 0) {
        throw new EngineError(
          'INVALID_INPUT',
          'preserveLeadingRows must be a non-negative integer.',
        );
      }
      const removedRows = removeEmptyRows(worksheet, preserveLeadingRows);
      if (removedRows > 0) workbook.revision += 1;
      return Object.freeze({
        kind: operation.kind,
        snapshot: snapshotWorkbook(workbook),
        removedRows,
      });
    }
    default:
      throw new EngineError('UNKNOWN_OPERATION', 'The engine does not support this operation.');
  }
}
