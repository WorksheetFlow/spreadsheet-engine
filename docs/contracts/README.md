# Engine Public API Contract

[简体中文](README.zh-CN.md) · [Documentation](../README.md)

Import the synchronous, in-memory API from `@worksheet-flow/spreadsheet-engine`. Source subpaths and storage layout are internal. `capabilities` reports support for workbook/worksheet snapshots, sparse cells, and operations; formula evaluation and events are not supported.

For the asynchronous Workflow Runtime port, see the [separate EngineBinding adapter](worksheet-flow-binding.md).

## Create and read

| API                                              | Behavior                                                                                                                               |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `createSpreadsheetEngine()`                      | Creates an isolated workbook store. Workbook and worksheet IDs are opaque handles, not persistent identifiers.                         |
| `createWorkbook({ worksheetName, rows }?)`       | Copies row values and returns a revision-`0` snapshot with one worksheet. Both options are optional; the default is an empty `Sheet1`. |
| `getWorkbookSnapshot(workbookId)`                | Returns the current revision, worksheet dimensions, and stored cells in row-major order.                                               |
| `getCellValue(workbookId, worksheetId, address)` | Returns the cell value, or `null` when unset.                                                                                          |
| `readRange(workbookId, worksheetId, range?)`     | Returns an immutable rectangular value matrix. Omit `range` to read the worksheet's logical extent.                                    |

- Values are strings, finite numbers, booleans, or `null`. There is no type inference: `'0012'`, `'42.00'`, and `'=1+1'` are literal text. Only `kind: 'value'` cells are emitted in snapshots.
- The logical extent starts at `A1`. Input row count includes empty records (`[]`), and column count is the longest input row. A short row is padded with `null` on dense reads. Snapshots are deeply frozen and sparse: `null` is not stored, but an explicit `''` is retained.
- Addresses are case-insensitive A1 references in `A1:XFD1048576`. Ranges are inclusive (`A1` or `A1:B2`), with top-left first. Cells outside the logical extent but within the address space read as `null`. Split large reads into ranges of up to 1,000,000 cells; when width is zero, each returned row still counts toward that limit.
- Workbooks live for the lifetime of their Engine instance. There is no close, persistence, multi-sheet editing, or restore-from-snapshot API yet.

## Apply operations

`applyOperation(workbookId, operation)` validates the request before changing state. Every operation names a `worksheetId` and returns a discriminated result with `kind` and the resulting `snapshot`. A write that changes state advances the workbook revision once. Rejected operations and no-ops do not change the revision, and prior snapshots remain unchanged.

| Operation `kind`  | Inputs and semantics                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setCellValue`    | Accepts `address` and `value`. A non-null value can extend the logical dimensions. `null` clears a stored cell without shrinking the dimensions. Writing the same value is a no-op.                                                                                                                                                                                                   |
| `removeEmptyRows` | Accepts optional `preserveLeadingRows` (default `0`), a non-negative safe integer. Up to that many leading rows are protected even if blank. A data row is blank if all its cells are missing, `null`, or `''`. Whitespace, `0`, and `false` keep a row. Preserves surviving row order, field values, and worksheet width, shifts their cell addresses up, and returns `removedRows`. |

For the WorksheetFlow CSV workflow, decode values outside the engine, pass an empty physical record as `[]`, and preserve one row for the header. On export, the Desktop adapter encodes missing `null` cells as empty fields. File I/O, byte encoding, CSV validation, preview, and saving are not engine responsibilities.

## Write and read a cell

```ts
import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine';

const engine = createSpreadsheetEngine();
const workbook = engine.createWorkbook();
const [sheet] = workbook.worksheets;
if (!sheet) throw new Error('Expected the initial worksheet.');

const result = engine.applyOperation(workbook.id, {
  kind: 'setCellValue',
  worksheetId: sheet.id,
  address: 'B2',
  value: '0012',
});

console.log(result.snapshot.revision);
console.log(engine.readRange(workbook.id, sheet.id, 'A1:B2'));
```

The revision is `1`, and `B2` contains the original string. `workbook` still describes the revision-`0` empty workbook.

## Errors

The API throws `EngineError`. Check `error.code` rather than the human-readable message.

| Code                  | Meaning                                                                    |
| --------------------- | -------------------------------------------------------------------------- |
| `WORKBOOK_NOT_FOUND`  | The workbook handle is not in this engine.                                 |
| `WORKSHEET_NOT_FOUND` | The worksheet handle is not in the requested workbook.                     |
| `INVALID_INPUT`       | Invalid creation options, row shape, cell value, or preserved row count.   |
| `INVALID_ADDRESS`     | A cell address, including a range endpoint, is malformed or out of bounds. |
| `INVALID_RANGE`       | A range is malformed or has reversed endpoints.                            |
| `READ_LIMIT_EXCEEDED` | The requested dense read is too large.                                     |
| `UNKNOWN_OPERATION`   | The operation kind is unsupported.                                         |
