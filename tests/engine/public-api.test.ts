import { describe, expect, it } from 'vitest';
import { createSpreadsheetEngine, EngineError } from '../../packages/engine/src/index.js';
import type {
  EngineErrorCode,
  EngineOperation,
  WorkbookSnapshot,
} from '../../packages/engine/src/index.js';
import { expectedRemovedRows, expectedRows, inputRows } from '../fixtures/remove-empty-rows.mjs';

function firstWorksheet(snapshot: WorkbookSnapshot) {
  const [worksheet] = snapshot.worksheets;
  if (!worksheet) throw new Error('Expected one worksheet.');
  return worksheet;
}

function expectError(run: () => unknown, code: EngineErrorCode) {
  expect(run).toThrow(expect.objectContaining({ name: 'EngineError', code }));
}

describe('Workbook and range reads', () => {
  it('creates an empty sheet and isolates workbook handles from other engines', () => {
    const engine = createSpreadsheetEngine();
    const otherEngine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook();
    const anotherWorkbook = otherEngine.createWorkbook();
    const worksheet = firstWorksheet(workbook);

    expect(workbook.revision).toBe(0);
    expect(worksheet).toMatchObject({ name: 'Sheet1', rowCount: 0, columnCount: 0, cells: [] });
    expect(engine.readRange(workbook.id, worksheet.id)).toEqual([]);
    expect(anotherWorkbook.id).not.toBe(workbook.id);
    expectError(() => otherEngine.getWorkbookSnapshot(workbook.id), 'WORKBOOK_NOT_FOUND');
    expectError(
      () => engine.getCellValue(workbook.id, firstWorksheet(anotherWorkbook).id, 'A1'),
      'WORKSHEET_NOT_FOUND',
    );
  });

  it('copies row values and produces frozen sparse snapshots and dense ranges', () => {
    const engine = createSpreadsheetEngine();
    const rows = [['0012', '', null], [], [null, false]];
    const workbook = engine.createWorkbook({ worksheetName: 'Suppliers', rows });
    const worksheet = firstWorksheet(workbook);
    rows[0]?.splice(0, 3, 'replaced');
    rows.push(['new row']);

    expect(worksheet).toMatchObject({ name: 'Suppliers', rowCount: 3, columnCount: 3 });
    expect(worksheet.cells).toEqual([
      { address: 'A1', content: { kind: 'value', value: '0012' } },
      { address: 'B1', content: { kind: 'value', value: '' } },
      { address: 'B3', content: { kind: 'value', value: false } },
    ]);
    expect(engine.getCellValue(workbook.id, worksheet.id, 'a1')).toBe('0012');
    expect(engine.getCellValue(workbook.id, worksheet.id, 'D4')).toBeNull();
    const range = engine.readRange(workbook.id, worksheet.id, 'b1:c3');
    expect(range).toEqual([
      ['', null],
      [null, null],
      [false, null],
    ]);
    expect(engine.readRange(workbook.id, worksheet.id, 'B3')).toEqual([[false]]);
    expect(Object.isFrozen(range)).toBe(true);
    expect(Object.isFrozen(range[0])).toBe(true);
    expect(Object.isFrozen(workbook)).toBe(true);
    expect(Object.isFrozen(workbook.worksheets)).toBe(true);
    expect(Object.isFrozen(worksheet)).toBe(true);
    expect(Object.isFrozen(worksheet.cells)).toBe(true);
    expect(Object.isFrozen(worksheet.cells[0])).toBe(true);
    expect(Object.isFrozen(worksheet.cells[0]?.content)).toBe(true);
    expect(engine.getWorkbookSnapshot(workbook.id)).toEqual(workbook);
  });

  it('rejects invalid workbook values, addresses, and oversized dense reads', () => {
    const engine = createSpreadsheetEngine();
    expect(() => engine.createWorkbook({ worksheetName: ' ' })).toThrow(EngineError);
    expectError(() => engine.createWorkbook({ rows: [[NaN]] }), 'INVALID_INPUT');
    expectError(() => engine.createWorkbook({ rows: [Array(1)] }), 'INVALID_INPUT');
    expectError(() => engine.createWorkbook({ rows: [Array(16_385).fill(null)] }), 'INVALID_INPUT');

    const workbook = engine.createWorkbook();
    const { id: worksheetId } = firstWorksheet(workbook);
    for (const address of ['A0', 'A01', 'A1 ', '$A$1', 'XFE1', 'A1048577']) {
      expectError(() => engine.getCellValue(workbook.id, worksheetId, address), 'INVALID_ADDRESS');
    }
    expect(engine.getCellValue(workbook.id, worksheetId, 'XFD1048576')).toBeNull();
    for (const range of ['A1:', 'B1:A3', 'A2:B1', 'A1:B2:C3']) {
      expectError(() => engine.readRange(workbook.id, worksheetId, range), 'INVALID_RANGE');
    }
    expectError(
      () => engine.readRange(workbook.id, worksheetId, 'A1:XFD1048576'),
      'READ_LIMIT_EXCEEDED',
    );
  });
});

describe('Engine operations', () => {
  it('writes and clears cells without changing existing snapshots or incrementing on no-ops', () => {
    const engine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook({ rows: [[1]] });
    const { id: worksheetId } = firstWorksheet(workbook);
    const write = (value: number | null) =>
      engine.applyOperation(workbook.id, {
        kind: 'setCellValue',
        worksheetId,
        address: 'aa3',
        value,
      });

    const written = write(0).snapshot;
    expect(written.revision).toBe(1);
    expect(firstWorksheet(written)).toMatchObject({
      rowCount: 3,
      columnCount: 27,
      cells: [
        { address: 'A1', content: { kind: 'value', value: 1 } },
        { address: 'AA3', content: { kind: 'value', value: 0 } },
      ],
    });
    expect(write(0).snapshot).toEqual(written);
    const cleared = write(null).snapshot;
    expect(cleared.revision).toBe(2);
    expect(firstWorksheet(cleared)).toMatchObject({
      rowCount: 3,
      columnCount: 27,
      cells: [{ address: 'A1', content: { kind: 'value', value: 1 } }],
    });
    expect(write(null).snapshot).toEqual(cleared);
    expect(firstWorksheet(workbook)).toMatchObject({ rowCount: 1, columnCount: 1 });
    expect(firstWorksheet(written).cells).toHaveLength(2);
  });

  it('removes the two blank data rows from the M5 supplier sample without coercing values', () => {
    const engine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook({ rows: inputRows });
    const { id: worksheetId } = firstWorksheet(workbook);
    const result = engine.applyOperation(workbook.id, {
      kind: 'removeEmptyRows',
      worksheetId,
      preserveLeadingRows: 1,
    });

    expect(result).toMatchObject({ kind: 'removeEmptyRows', removedRows: expectedRemovedRows });
    expect(result.snapshot.id).toBe(workbook.id);
    expect(result.snapshot.revision).toBe(1);
    expect(engine.getWorkbookSnapshot(workbook.id)).toEqual(result.snapshot);
    expect(engine.readRange(workbook.id, worksheetId)).toEqual(expectedRows);
    expect(firstWorksheet(result.snapshot)).toMatchObject({
      id: worksheetId,
      rowCount: 4,
      columnCount: 3,
    });
    expect(firstWorksheet(result.snapshot).cells).toContainEqual({
      address: 'A3',
      content: { kind: 'value', value: '南方商贸' },
    });
    expect(firstWorksheet(workbook).rowCount).toBe(6);
  });

  it('preserves protected blank rows, whitespace, false and zero; repeated cleanup is a no-op', () => {
    const engine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook({
      rows: [[null], [], [''], [0], [false], [' '], [null]],
    });
    const { id: worksheetId } = firstWorksheet(workbook);
    const operation = { kind: 'removeEmptyRows', worksheetId, preserveLeadingRows: 2 } as const;

    const result = engine.applyOperation(workbook.id, operation);
    expect(result).toMatchObject({ removedRows: 2 });
    expect(engine.readRange(workbook.id, worksheetId)).toEqual([
      [null],
      [null],
      [0],
      [false],
      [' '],
    ]);
    expect(engine.applyOperation(workbook.id, operation)).toEqual({
      kind: 'removeEmptyRows',
      snapshot: result.snapshot,
      removedRows: 0,
    });
  });

  it('compacts sparse rows in coordinate order and keeps the width when all rows are removed', () => {
    const engine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook();
    const { id: worksheetId } = firstWorksheet(workbook);
    const write = (address: string, value: string | null) =>
      engine.applyOperation(workbook.id, { kind: 'setCellValue', worksheetId, address, value });
    const remove = () =>
      engine.applyOperation(workbook.id, { kind: 'removeEmptyRows', worksheetId });

    write('B5', 'later');
    write('A2', 'earlier');
    expect(remove()).toMatchObject({ removedRows: 3 });
    expect(engine.readRange(workbook.id, worksheetId)).toEqual([
      ['earlier', null],
      [null, 'later'],
    ]);
    write('A1', null);
    write('B2', null);
    const result = remove();
    expect(result).toMatchObject({ removedRows: 2 });
    expect(firstWorksheet(result.snapshot)).toMatchObject({
      rowCount: 0,
      columnCount: 2,
      cells: [],
    });
    expect(engine.readRange(workbook.id, worksheetId)).toEqual([]);
  });

  it('rejects invalid operations before mutating or advancing the revision', () => {
    const engine = createSpreadsheetEngine();
    const workbook = engine.createWorkbook({ rows: [['header'], []] });
    const { id: worksheetId } = firstWorksheet(workbook);
    expectError(
      () =>
        engine.applyOperation(workbook.id, {
          kind: 'setCellValue',
          worksheetId,
          address: 'A1',
          value: Infinity,
        }),
      'INVALID_INPUT',
    );
    expectError(
      () =>
        engine.applyOperation(workbook.id, {
          kind: 'setCellValue',
          worksheetId,
          address: 'A0',
          value: 3,
        }),
      'INVALID_ADDRESS',
    );
    for (const preserveLeadingRows of [-1, 0.5, Infinity]) {
      expectError(
        () =>
          engine.applyOperation(workbook.id, {
            kind: 'removeEmptyRows',
            worksheetId,
            preserveLeadingRows,
          }),
        'INVALID_INPUT',
      );
    }
    expectError(
      () => engine.applyOperation(workbook.id, { kind: 'unknown' } as unknown as EngineOperation),
      'UNKNOWN_OPERATION',
    );
    expect(engine.getWorkbookSnapshot(workbook.id)).toEqual(workbook);
  });
});
