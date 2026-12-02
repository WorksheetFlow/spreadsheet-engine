import { EngineError } from '../errors/engine-error.js';
import type {
  AddWorksheetOperation,
  CreateWorkbookInput,
  WorkbookId,
  WorkbookSnapshot,
  WorksheetId,
} from '../types/public.js';
import { assertWorksheetName, createWorksheet, snapshotWorksheet } from '../worksheet/worksheet.js';
import type { Worksheet } from '../worksheet/worksheet.js';

export interface Workbook {
  readonly id: WorkbookId;
  readonly worksheets: Map<WorksheetId, Worksheet>;
  nextWorksheetNumber: number;
  revision: number;
}

let nextWorkbookId = 1;

export function createWorkbook(input: CreateWorkbookInput): Workbook {
  const id = `workbook-${nextWorkbookId}` as WorkbookId;
  const worksheet = createWorksheet(`${id}-sheet-1` as WorksheetId, input);
  nextWorkbookId += 1;
  return {
    id,
    worksheets: new Map([[worksheet.id, worksheet]]),
    nextWorksheetNumber: 2,
    revision: 0,
  };
}

export function getWorksheet(workbook: Workbook, id: WorksheetId): Worksheet {
  const worksheet = workbook.worksheets.get(id);
  if (!worksheet) {
    throw new EngineError('WORKSHEET_NOT_FOUND', 'Worksheet was not found in this workbook.');
  }
  return worksheet;
}

function assertUniqueName(workbook: Workbook, name: string, except?: WorksheetId): void {
  const key = name.toLowerCase();
  for (const worksheet of workbook.worksheets.values()) {
    if (worksheet.id !== except && worksheet.name.toLowerCase() === key) {
      throw new EngineError('INVALID_INPUT', 'Worksheet names must be unique within a workbook.');
    }
  }
}

export function addWorksheet(
  workbook: Workbook,
  { name, rows = [] }: AddWorksheetOperation,
): WorksheetId {
  assertWorksheetName(name);
  assertUniqueName(workbook, name);
  const id = `${workbook.id}-sheet-${workbook.nextWorksheetNumber}` as WorksheetId;
  const worksheet = createWorksheet(id, { worksheetName: name, rows });
  workbook.worksheets.set(id, worksheet);
  workbook.nextWorksheetNumber += 1;
  return id;
}

export function renameWorksheet(workbook: Workbook, id: WorksheetId, name: string): boolean {
  const worksheet = getWorksheet(workbook, id);
  assertWorksheetName(name);
  if (worksheet.name === name) return false;
  assertUniqueName(workbook, name, id);
  worksheet.name = name;
  return true;
}

export function removeWorksheet(workbook: Workbook, id: WorksheetId): void {
  getWorksheet(workbook, id);
  if (workbook.worksheets.size === 1) {
    throw new EngineError('INVALID_INPUT', 'Cannot remove the last worksheet.');
  }
  workbook.worksheets.delete(id);
}

export function snapshotWorkbook(workbook: Workbook): WorkbookSnapshot {
  return Object.freeze({
    id: workbook.id,
    revision: workbook.revision,
    worksheets: Object.freeze(Array.from(workbook.worksheets.values(), snapshotWorksheet)),
  });
}
