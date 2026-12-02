import type {
  CellAddress,
  CellValue,
  CreateWorkbookInput,
  EngineCapabilities,
  EngineOperation,
  OperationResult,
  RangeAddress,
  WorkbookId,
  WorkbookSnapshot,
  WorksheetId,
} from '../types/public.js';

/** Public facade contract. Implementation and lifecycle details are intentionally opaque. */
export interface SpreadsheetEngine {
  readonly capabilities: EngineCapabilities;
  createWorkbook(input?: CreateWorkbookInput): WorkbookSnapshot;
  getWorkbookSnapshot(workbookId: WorkbookId): WorkbookSnapshot;
  getCellValue(workbookId: WorkbookId, worksheetId: WorksheetId, address: CellAddress): CellValue;
  readRange(
    workbookId: WorkbookId,
    worksheetId: WorksheetId,
    range?: RangeAddress,
  ): readonly (readonly CellValue[])[];
  applyOperation(workbookId: WorkbookId, operation: EngineOperation): OperationResult;
}
