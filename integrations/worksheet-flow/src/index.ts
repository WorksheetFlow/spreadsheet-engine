import type {
  EngineBinding,
  EngineOperationRequest,
  EngineOperationResult,
  WorkbookRef,
} from '@worksheet-flow/contracts';
import { EngineError } from '@worksheet-flow/spreadsheet-engine';
import type {
  OperationResult,
  SpreadsheetEngine,
  WorkbookId,
  WorksheetId,
} from '@worksheet-flow/spreadsheet-engine';

export interface RemoveEmptyRowsBindingResult extends EngineOperationResult {
  readonly value: Extract<OperationResult, { kind: 'removeEmptyRows' }>;
}

export interface SpreadsheetEngineBinding extends EngineBinding {
  registerWorkbook(workbookId: WorkbookId): WorkbookRef;
  invoke(request: EngineOperationRequest): Promise<RemoveEmptyRowsBindingResult>;
}

function readPreserveLeadingRows(parameters: EngineOperationRequest['parameters']): number {
  if (parameters === undefined) return 0;
  if (
    parameters === null ||
    typeof parameters !== 'object' ||
    Array.isArray(parameters) ||
    Object.keys(parameters).some((key) => key !== 'preserveLeadingRows')
  ) {
    throw new EngineError('INVALID_INPUT', 'Expected only the preserveLeadingRows parameter.');
  }
  if (!Object.hasOwn(parameters, 'preserveLeadingRows')) return 0;

  const value = parameters.preserveLeadingRows;
  if (typeof value !== 'number') {
    throw new EngineError('INVALID_INPUT', 'preserveLeadingRows must be a non-negative integer.');
  }
  return value;
}

export function createEngineBinding(engine: SpreadsheetEngine): SpreadsheetEngineBinding {
  const workbooks = new Map<WorkbookRef, { workbookId: WorkbookId; worksheetId: WorksheetId }>();

  return {
    capabilities: engine.capabilities,
    registerWorkbook(workbookId) {
      const { worksheets } = engine.getWorkbookSnapshot(workbookId);
      const [worksheet] = worksheets;
      if (worksheets.length !== 1 || !worksheet) {
        throw new EngineError(
          'INVALID_INPUT',
          'The workflow binding requires exactly one worksheet.',
        );
      }

      const workbook = `engine-binding:${workbookId}` as WorkbookRef;
      workbooks.set(workbook, { workbookId, worksheetId: worksheet.id });
      return workbook;
    },
    async invoke(request) {
      if (request?.name !== 'removeEmptyRows') {
        throw new EngineError(
          'UNKNOWN_OPERATION',
          'The workflow binding does not support this operation.',
        );
      }

      const target = workbooks.get(request.workbook);
      if (!target) {
        throw new EngineError(
          'WORKBOOK_NOT_FOUND',
          'Workbook was not registered with this binding.',
        );
      }
      const value = engine.applyOperation(target.workbookId, {
        kind: 'removeEmptyRows',
        worksheetId: target.worksheetId,
        preserveLeadingRows: readPreserveLeadingRows(request.parameters),
      });
      if (value.kind !== 'removeEmptyRows') {
        throw new Error('Engine returned an unexpected result for removeEmptyRows.');
      }
      return Object.freeze({ workbook: request.workbook, value });
    },
  };
}
