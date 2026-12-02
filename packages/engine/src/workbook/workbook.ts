import { EngineError } from '../errors/engine-error.js';
import type {
  CreateWorkbookInput,
  WorkbookId,
  WorkbookSnapshot,
  WorksheetId,
} from '../types/public.js';
import { createWorksheet, snapshotWorksheet } from '../worksheet/worksheet.js';
import type { Worksheet } from '../worksheet/worksheet.js';

export interface Workbook {
  readonly id: WorkbookId;
  readonly worksheet: Worksheet;
  revision: number;
}

let nextWorkbookId = 1;

export function createWorkbook(input: CreateWorkbookInput): Workbook {
  const id = `workbook-${nextWorkbookId}` as WorkbookId;
  const worksheet = createWorksheet(`${id}-sheet-1` as WorksheetId, input);
  nextWorkbookId += 1;
  return { id, worksheet, revision: 0 };
}

export function getWorksheet(workbook: Workbook, id: WorksheetId): Worksheet {
  if (id !== workbook.worksheet.id) {
    throw new EngineError('WORKSHEET_NOT_FOUND', 'Worksheet was not found in this workbook.');
  }
  return workbook.worksheet;
}

export function snapshotWorkbook(workbook: Workbook): WorkbookSnapshot {
  return Object.freeze({
    id: workbook.id,
    revision: workbook.revision,
    worksheets: Object.freeze([snapshotWorksheet(workbook.worksheet)]),
  });
}
