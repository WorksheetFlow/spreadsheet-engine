import { assertCellValue } from '../cell/value.js';
import { EngineError } from '../errors/engine-error.js';
import { parseCellAddress } from '../range/address.js';
import type { EngineOperation, OperationResult } from '../types/public.js';
import {
  addWorksheet,
  getWorksheet,
  removeWorksheet,
  renameWorksheet,
  snapshotWorkbook,
} from '../workbook/workbook.js';
import type { Workbook } from '../workbook/workbook.js';
import {
  editWorksheetAxis,
  removeEmptyRows,
  setCellValue,
  setRangeValues,
} from '../worksheet/worksheet.js';

function commitSnapshot(workbook: Workbook, changed: boolean) {
  if (changed) workbook.revision += 1;
  return snapshotWorkbook(workbook);
}

export function executeOperation(workbook: Workbook, operation: EngineOperation): OperationResult {
  switch (operation?.kind) {
    case 'setCellValue': {
      const worksheet = getWorksheet(workbook, operation.worksheetId);
      const position = parseCellAddress(operation.address);
      assertCellValue(operation.value);
      const changed = setCellValue(worksheet, position, operation.value);
      return Object.freeze({ kind: operation.kind, snapshot: commitSnapshot(workbook, changed) });
    }
    case 'setRangeValues': {
      const worksheet = getWorksheet(workbook, operation.worksheetId);
      const changed = setRangeValues(worksheet, operation.range, operation.values);
      return Object.freeze({ kind: operation.kind, snapshot: commitSnapshot(workbook, changed) });
    }
    case 'addWorksheet': {
      const worksheetId = addWorksheet(workbook, operation);
      return Object.freeze({
        kind: operation.kind,
        snapshot: commitSnapshot(workbook, true),
        worksheetId,
      });
    }
    case 'renameWorksheet': {
      const changed = renameWorksheet(workbook, operation.worksheetId, operation.name);
      return Object.freeze({ kind: operation.kind, snapshot: commitSnapshot(workbook, changed) });
    }
    case 'removeWorksheet': {
      removeWorksheet(workbook, operation.worksheetId);
      return Object.freeze({ kind: operation.kind, snapshot: commitSnapshot(workbook, true) });
    }
    case 'insertRows':
    case 'deleteRows':
    case 'insertColumns':
    case 'deleteColumns': {
      const { kind, worksheetId, index, count = 1 } = operation;
      const worksheet = getWorksheet(workbook, worksheetId);
      const axis = kind === 'insertRows' || kind === 'deleteRows' ? 'row' : 'column';
      const action = kind === 'insertRows' || kind === 'insertColumns' ? 'insert' : 'delete';
      editWorksheetAxis(worksheet, axis, action, index, count);
      return Object.freeze({ kind, snapshot: commitSnapshot(workbook, true) });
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
      return Object.freeze({
        kind: operation.kind,
        snapshot: commitSnapshot(workbook, removedRows > 0),
        removedRows,
      });
    }
    default:
      throw new EngineError('UNKNOWN_OPERATION', 'The engine does not support this operation.');
  }
}
