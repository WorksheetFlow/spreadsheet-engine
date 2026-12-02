/** Stable public identifiers. Branded IDs prevent accidental cross-entity use. */
export type WorkbookId = string & { readonly __brand: 'WorkbookId' };
export type WorksheetId = string & { readonly __brand: 'WorksheetId' };
export type CellAddress = string;
export type RangeAddress = string;

/** Raw cell input. Formula support is represented separately and not evaluated yet. */
export type CellValue = string | number | boolean | null;
export type CellContent =
  | { readonly kind: 'value'; readonly value: CellValue }
  | { readonly kind: 'formula'; readonly formula: string };

export interface CellSnapshot {
  readonly address: CellAddress;
  readonly content: CellContent;
}

export interface WorksheetSnapshot {
  readonly id: WorksheetId;
  readonly name: string;
  readonly rowCount: number;
  readonly columnCount: number;
  readonly cells: readonly CellSnapshot[];
}

export interface WorkbookSnapshot {
  readonly id: WorkbookId;
  readonly revision: number;
  readonly worksheets: readonly WorksheetSnapshot[];
}

export interface CreateWorkbookInput {
  readonly worksheetName?: string;
  readonly rows?: readonly (readonly CellValue[])[];
}

export interface SetCellValueOperation {
  readonly kind: 'setCellValue';
  readonly worksheetId: WorksheetId;
  readonly address: CellAddress;
  readonly value: CellValue;
}

export interface SetRangeValuesOperation {
  readonly kind: 'setRangeValues';
  readonly worksheetId: WorksheetId;
  readonly range: RangeAddress;
  readonly values: readonly (readonly CellValue[])[];
}

export interface AddWorksheetOperation {
  readonly kind: 'addWorksheet';
  readonly name: string;
  readonly rows?: readonly (readonly CellValue[])[];
}

export interface RenameWorksheetOperation {
  readonly kind: 'renameWorksheet';
  readonly worksheetId: WorksheetId;
  readonly name: string;
}

export interface RemoveWorksheetOperation {
  readonly kind: 'removeWorksheet';
  readonly worksheetId: WorksheetId;
}

interface EditAxisInput {
  readonly worksheetId: WorksheetId;
  readonly index: number;
  readonly count?: number;
}

export interface InsertRowsOperation extends EditAxisInput {
  readonly kind: 'insertRows';
}

export interface DeleteRowsOperation extends EditAxisInput {
  readonly kind: 'deleteRows';
}

export interface InsertColumnsOperation extends EditAxisInput {
  readonly kind: 'insertColumns';
}

export interface DeleteColumnsOperation extends EditAxisInput {
  readonly kind: 'deleteColumns';
}

export interface RemoveEmptyRowsOperation {
  readonly kind: 'removeEmptyRows';
  readonly worksheetId: WorksheetId;
  readonly preserveLeadingRows?: number;
}

export type EngineOperation =
  | SetCellValueOperation
  | SetRangeValuesOperation
  | AddWorksheetOperation
  | RenameWorksheetOperation
  | RemoveWorksheetOperation
  | InsertRowsOperation
  | DeleteRowsOperation
  | InsertColumnsOperation
  | DeleteColumnsOperation
  | RemoveEmptyRowsOperation;

interface SnapshotResult<Kind extends EngineOperation['kind']> {
  readonly kind: Kind;
  readonly snapshot: WorkbookSnapshot;
}

type SnapshotOnlyKind = Exclude<EngineOperation['kind'], 'addWorksheet' | 'removeEmptyRows'>;

export type OperationResult =
  | { [Kind in SnapshotOnlyKind]: SnapshotResult<Kind> }[SnapshotOnlyKind]
  | (SnapshotResult<'addWorksheet'> & { readonly worksheetId: WorksheetId })
  | (SnapshotResult<'removeEmptyRows'> & { readonly removedRows: number });

export interface EngineCapabilities {
  readonly workbookSnapshots: true;
  readonly worksheetSnapshots: true;
  readonly sparseCells: true;
  readonly formulas: false;
  readonly operations: true;
  readonly events: false;
}
