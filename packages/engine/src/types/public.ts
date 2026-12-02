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

export interface RemoveEmptyRowsOperation {
  readonly kind: 'removeEmptyRows';
  readonly worksheetId: WorksheetId;
  readonly preserveLeadingRows?: number;
}

export type EngineOperation = SetCellValueOperation | RemoveEmptyRowsOperation;

export type OperationResult =
  | { readonly kind: 'setCellValue'; readonly snapshot: WorkbookSnapshot }
  | {
      readonly kind: 'removeEmptyRows';
      readonly snapshot: WorkbookSnapshot;
      readonly removedRows: number;
    };

export interface EngineCapabilities {
  readonly workbookSnapshots: true;
  readonly worksheetSnapshots: true;
  readonly sparseCells: true;
  readonly formulas: false;
  readonly operations: true;
  readonly events: false;
}
