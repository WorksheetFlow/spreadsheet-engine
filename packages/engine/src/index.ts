export { createSpreadsheetEngine } from './api/create-engine.js';
export type { SpreadsheetEngine } from './api/public-contract.js';
export { EngineError } from './errors/engine-error.js';
export type { EngineErrorCode } from './errors/engine-error.js';
export type {
  CellAddress,
  CellContent,
  CellSnapshot,
  CellValue,
  CreateWorkbookInput,
  EngineCapabilities,
  EngineOperation,
  OperationResult,
  RangeAddress,
  RemoveEmptyRowsOperation,
  SetCellValueOperation,
  WorkbookId,
  WorkbookSnapshot,
  WorksheetId,
  WorksheetSnapshot,
} from './types/public.js';

export const ENGINE_PACKAGE_STATUS = 'foundation';
