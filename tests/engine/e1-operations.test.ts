import { describe, expect, it } from 'vitest';
import { createSpreadsheetEngine } from '../../packages/engine/src/index.js';
import type {
  CreateWorkbookInput,
  EngineErrorCode,
  EngineOperation,
} from '../../packages/engine/src/index.js';

function openWorkbook(input?: CreateWorkbookInput) {
  const engine = createSpreadsheetEngine();
  const workbook = engine.createWorkbook(input);
  const [sheet] = workbook.worksheets;
  if (!sheet) throw new Error('Expected an initial worksheet.');
  return {
    engine,
    workbook,
    sheet,
    apply: (operation: EngineOperation) => engine.applyOperation(workbook.id, operation),
    snapshot: () => engine.getWorkbookSnapshot(workbook.id),
    read: (range?: string) => engine.readRange(workbook.id, sheet.id, range),
  };
}

function expectEngineError(run: () => unknown, code: EngineErrorCode = 'INVALID_INPUT') {
  expect(run).toThrow(expect.objectContaining({ name: 'EngineError', code }));
}

describe('Range writes', () => {
  it('writes a rectangle once, preserves literal values, and leaves prior snapshots unchanged', () => {
    const { workbook, sheet, apply, read, snapshot } = openWorkbook({
      rows: [
        [null, 'header'],
        [null, 'old', 'clear'],
      ],
    });
    const values = [
      ['0012', null, false],
      [0, '', null],
    ];
    const operation = {
      kind: 'setRangeValues',
      worksheetId: sheet.id,
      range: 'b2:d3',
      values,
    } as const;
    const written = apply(operation);
    expect(written.snapshot.revision).toBe(1);
    expect(written.snapshot.worksheets[0]).toMatchObject({ rowCount: 3, columnCount: 4 });
    expect(read('A1:D3')).toEqual([
      [null, 'header', null, null],
      [null, '0012', null, false],
      [null, 0, '', null],
    ]);
    expect(apply(operation).snapshot).toEqual(written.snapshot);
    expect(apply({ ...operation, range: 'XFD1048576', values: [[null]] }).snapshot).toEqual(
      written.snapshot,
    );
    values[0]?.splice(0, 1, 'changed outside engine');
    expect(snapshot()).toEqual(written.snapshot);
    expect(workbook.worksheets[0]?.cells).toEqual([
      { address: 'B1', content: { kind: 'value', value: 'header' } },
      { address: 'B2', content: { kind: 'value', value: 'old' } },
      { address: 'C2', content: { kind: 'value', value: 'clear' } },
    ]);
  });

  it('rejects malformed, oversized, ragged, sparse or invalid input without partial writes', () => {
    const { workbook, sheet, apply, snapshot } = openWorkbook({ rows: [['unchanged']] });
    const operation = {
      kind: 'setRangeValues',
      worksheetId: sheet.id,
      range: 'A1:B2',
      values: [
        [1, 2],
        [3, 4],
      ],
    } as const;
    expectEngineError(() => apply({ ...operation, range: 'B2:A1' }), 'INVALID_RANGE');
    expectEngineError(() => apply({ ...operation, range: 'A0:B2' }), 'INVALID_ADDRESS');
    expectEngineError(
      () => apply({ ...operation, range: 'A1:XFD1048576' }),
      'WRITE_LIMIT_EXCEEDED',
    );
    expectEngineError(() => apply({ ...operation, values: [[1, 2]] }));
    expectEngineError(() => apply({ ...operation, values: [[1, 2], [3]] }));
    expectEngineError(() => apply({ ...operation, values: [[1, 2], Array(2)] }));
    expectEngineError(() =>
      apply({
        ...operation,
        values: [
          [1, 2],
          [3, NaN],
        ],
      }),
    );
    expect(snapshot()).toEqual(workbook);
  });
});

describe('Worksheet lifecycle', () => {
  it('adds sheets in order, renames without replacing handles, and never reuses a removed ID', () => {
    const { engine, workbook, sheet, apply, snapshot } = openWorkbook({ rows: [['original']] });
    const added = apply({ kind: 'addWorksheet', name: 'Data', rows: [[9]] });
    if (added.kind !== 'addWorksheet') throw new Error('Expected a new worksheet.');
    const worksheetId = added.worksheetId;
    expect(added.snapshot.revision).toBe(1);
    expect(added.snapshot.worksheets.map(({ id }) => id)).toEqual([sheet.id, worksheetId]);

    const rename = { kind: 'renameWorksheet', worksheetId, name: 'DATA' } as const;
    const renamed = apply(rename).snapshot;
    expect(renamed.revision).toBe(2);
    expect(renamed.worksheets[1]).toMatchObject({ id: worksheetId, name: 'DATA' });
    expect(added.snapshot.worksheets[1]?.name).toBe('Data');
    expect(apply(rename).snapshot).toEqual(renamed);

    apply({ kind: 'setRangeValues', worksheetId, range: 'A1', values: [[10]] });
    apply({ kind: 'insertRows', worksheetId, index: 1 });
    expect(engine.readRange(workbook.id, worksheetId)).toEqual([[null], [10]]);
    expect(snapshot().worksheets[0]).toEqual(sheet);

    const removed = apply({ kind: 'removeWorksheet', worksheetId }).snapshot;
    expect(removed.revision).toBe(5);
    expect(removed.worksheets).toEqual([sheet]);
    expectEngineError(
      () => engine.getCellValue(workbook.id, worksheetId, 'A1'),
      'WORKSHEET_NOT_FOUND',
    );
    const replacement = apply({ kind: 'addWorksheet', name: 'Data' });
    expect(replacement.snapshot.worksheets[1]?.id).not.toBe(worksheetId);
    expect(workbook.worksheets).toEqual([sheet]);
  });

  it('rejects duplicate or blank names, malformed rows, foreign IDs and last-sheet deletion', () => {
    const { workbook, sheet, apply, snapshot } = openWorkbook();
    expectEngineError(() => apply({ kind: 'removeWorksheet', worksheetId: sheet.id }));
    expectEngineError(() => apply({ kind: 'addWorksheet', name: 'sheet1' }));
    expectEngineError(() => apply({ kind: 'addWorksheet', name: 'New', rows: [[1], [Infinity]] }));
    expectEngineError(() => apply({ kind: 'addWorksheet', name: ' ' }));
    expectEngineError(() => apply({ kind: 'renameWorksheet', worksheetId: sheet.id, name: '' }));
    expectEngineError(
      () => apply({ kind: 'removeWorksheet', worksheetId: openWorkbook().sheet.id }),
      'WORKSHEET_NOT_FOUND',
    );
    expect(snapshot()).toEqual(workbook);

    const added = apply({ kind: 'addWorksheet', name: 'Notes' }).snapshot;
    expectEngineError(() =>
      apply({ kind: 'renameWorksheet', worksheetId: sheet.id, name: 'notes' }),
    );
    expect(snapshot()).toEqual(added);
  });
});

describe('Row and column edits', () => {
  it('moves sparse rows, supports appending, and preserves width when all rows are deleted', () => {
    const { sheet, apply, read } = openWorkbook({ rows: [['first'], [], [null, 'last']] });
    const worksheetId = sheet.id;
    const inserted = apply({ kind: 'insertRows', worksheetId, index: 2, count: 2 }).snapshot;
    expect(inserted.revision).toBe(1);
    expect(read('A4:B5')).toEqual([
      [null, null],
      [null, 'last'],
    ]);
    expect(
      apply({ kind: 'insertRows', worksheetId, index: 6 }).snapshot.worksheets[0],
    ).toMatchObject({
      rowCount: 6,
      columnCount: 2,
    });
    expect(apply({ kind: 'deleteRows', worksheetId, index: 1, count: 4 }).snapshot.revision).toBe(
      3,
    );
    expect(read()).toEqual([
      [null, 'last'],
      [null, null],
    ]);
    const empty = apply({ kind: 'deleteRows', worksheetId, index: 1, count: 2 }).snapshot;
    expect(empty.worksheets[0]).toMatchObject({ rowCount: 0, columnCount: 2, cells: [] });
    expect(inserted.worksheets[0]?.cells.map(({ address }) => address)).toEqual(['A1', 'B5']);
  });

  it('moves sparse columns and deletes the targeted cells without changing row count', () => {
    const { sheet, apply, read } = openWorkbook({ rows: [[1, null, 3], [], [null, 2]] });
    const worksheetId = sheet.id;
    const inserted = apply({ kind: 'insertColumns', worksheetId, index: 2, count: 2 }).snapshot;
    expect(inserted.worksheets[0]?.cells.map(({ address }) => address)).toEqual(['A1', 'E1', 'D3']);
    const deleted = apply({ kind: 'deleteColumns', worksheetId, index: 2, count: 3 }).snapshot;
    expect(deleted.revision).toBe(2);
    expect(read()).toEqual([
      [1, 3],
      [null, null],
      [null, null],
    ]);
    expect(
      apply({ kind: 'deleteColumns', worksheetId, index: 1, count: 2 }).snapshot.worksheets[0],
    ).toMatchObject({ rowCount: 3, columnCount: 0, cells: [] });
    expect(read()).toEqual([[], [], []]);
  });

  it('validates safe indexes, counts, logical bounds, and maximum sparse dimensions', () => {
    const { sheet, workbook, apply, snapshot, read } = openWorkbook({ rows: [[1]] });
    const worksheetId = sheet.id;
    for (const index of [0, 1.5, 3, Number.MAX_SAFE_INTEGER + 1]) {
      expectEngineError(() => apply({ kind: 'insertRows', worksheetId, index }));
    }
    for (const count of [-1, 0, 0.5, Infinity, 2]) {
      expectEngineError(() => apply({ kind: 'deleteColumns', worksheetId, index: 1, count }));
    }
    expectEngineError(() => apply({ kind: 'deleteRows', worksheetId, index: 2 }));
    expect(snapshot()).toEqual(workbook);

    apply({ kind: 'insertRows', worksheetId, index: 1, count: 1_048_575 });
    const maximum = apply({ kind: 'insertColumns', worksheetId, index: 1, count: 16_383 }).snapshot;
    expect(maximum.worksheets[0]).toMatchObject({ rowCount: 1_048_576, columnCount: 16_384 });
    expect(read('XFD1048576')).toEqual([[1]]);
    expectEngineError(() => apply({ kind: 'insertRows', worksheetId, index: 1_048_577 }));
    expectEngineError(() => apply({ kind: 'insertColumns', worksheetId, index: 1 }));
    expect(snapshot()).toEqual(maximum);
  });
});
