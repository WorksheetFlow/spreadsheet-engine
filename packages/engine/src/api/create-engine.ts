import { EngineError } from '../errors/engine-error.js';
import { executeOperation } from '../operations/execute-operation.js';
import { parseCellAddress } from '../range/address.js';
import type { EngineCapabilities, WorkbookId } from '../types/public.js';
import { createWorkbook, getWorksheet, snapshotWorkbook } from '../workbook/workbook.js';
import type { Workbook } from '../workbook/workbook.js';
import { getCellValue, readRange } from '../worksheet/worksheet.js';
import type { SpreadsheetEngine } from './public-contract.js';

const capabilities: EngineCapabilities = Object.freeze({
  workbookSnapshots: true,
  worksheetSnapshots: true,
  sparseCells: true,
  formulas: false,
  operations: true,
  events: false,
});

export function createSpreadsheetEngine(): SpreadsheetEngine {
  const workbooks = new Map<WorkbookId, Workbook>();

  function getWorkbook(id: WorkbookId): Workbook {
    const workbook = workbooks.get(id);
    if (!workbook) {
      throw new EngineError('WORKBOOK_NOT_FOUND', 'Workbook was not found in this engine.');
    }
    return workbook;
  }

  return {
    capabilities,
    createWorkbook(input = {}) {
      const workbook = createWorkbook(input);
      workbooks.set(workbook.id, workbook);
      return snapshotWorkbook(workbook);
    },
    getWorkbookSnapshot(workbookId) {
      return snapshotWorkbook(getWorkbook(workbookId));
    },
    getCellValue(workbookId, worksheetId, address) {
      return getCellValue(
        getWorksheet(getWorkbook(workbookId), worksheetId),
        parseCellAddress(address),
      );
    },
    readRange(workbookId, worksheetId, range) {
      return readRange(getWorksheet(getWorkbook(workbookId), worksheetId), range);
    },
    applyOperation(workbookId, operation) {
      return executeOperation(getWorkbook(workbookId), operation);
    },
  };
}
