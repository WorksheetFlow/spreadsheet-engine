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
- Workbook snapshots list worksheets in insertion order. Workbooks live for the lifetime of their Engine instance. There is no close, persistence, or restore-from-snapshot API yet.

## Apply operations

`applyOperation(workbookId, operation)` validates the request before changing state. All operations except `addWorksheet` target a `worksheetId`. Every operation returns a discriminated result with `kind` and the resulting `snapshot`. A change advances the workbook revision once. Rejections and no-ops do not advance it, and prior snapshots remain unchanged.

| Operation `kind`              | Inputs and semantics                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setCellValue`                | Accepts `address` and `value`. A non-null value can extend the logical dimensions. `null` clears a stored cell without shrinking the dimensions. Writing the same value is a no-op.                                                                                                                                                                                                   |
| `setRangeValues`              | Accepts an inclusive A1 `range` and a `values` matrix of exactly that size (up to 1,000,000 cells). The whole matrix must validate before any cell changes. Each value follows the `setCellValue` rules.                                                                                                                                                                              |
| `addWorksheet`                | Appends a sheet with `name` and optional initial `rows`, returning its `worksheetId`. Initial rows follow `createWorkbook` rules.                                                                                                                                                                                                                                                     |
| `renameWorksheet`             | Changes `name` without changing the sheet ID or position. The exact existing name is a no-op.                                                                                                                                                                                                                                                                                         |
| `removeWorksheet`             | Removes the sheet and invalidates its ID. Cannot remove the last worksheet.                                                                                                                                                                                                                                                                                                           |
| `insertRows`, `insertColumns` | Insert blank rows or columns before the one-based `index`; `extent + 1` appends. Shift later cells, increase the target dimension, and preserve the other dimension.                                                                                                                                                                                                                  |
| `deleteRows`, `deleteColumns` | Delete rows or columns from the one-based `index`. Shift later cells, decrease the target dimension, and preserve the other dimension.                                                                                                                                                                                                                                                |
| `removeEmptyRows`             | Accepts optional `preserveLeadingRows` (default `0`), a non-negative safe integer. Up to that many leading rows are protected even if blank. A data row is blank if all its cells are missing, `null`, or `''`. Whitespace, `0`, and `false` keep a row. Preserves surviving row order, field values, and worksheet width, shifts their cell addresses up, and returns `removedRows`. |

- Sheet names must not be blank and are unique within each workbook without regard to case. Names retain their supplied spelling, so a case-only rename is allowed. Removed IDs are never reused within the workbook.
- Row and column edits accept a positive safe-integer `count` (default `1`). Inserts cannot exceed A1 address bounds. Deletions must fit entirely within the logical extent and may reduce the edited dimension to zero. Blank positions consume logical space but do not allocate cells.

For the WorksheetFlow CSV workflow, decode values outside the engine, pass an empty physical record as `[]`, and preserve one row for the header. On export, the Desktop adapter encodes missing `null` cells as empty fields. File I/O, byte encoding, CSV validation, preview, and saving are not engine responsibilities.

## Add a sheet and write a range

```ts
import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine';

const engine = createSpreadsheetEngine();
const workbook = engine.createWorkbook();
const added = engine.applyOperation(workbook.id, { kind: 'addWorksheet', name: 'Invoices' });
if (added.kind !== 'addWorksheet') throw new Error('Expected a worksheet ID.');

const result = engine.applyOperation(workbook.id, {
  kind: 'setRangeValues',
  worksheetId: added.worksheetId,
  range: 'A1:B2',
  values: [
    ['Invoice', 'Total'],
    ['0012', 42],
  ],
});

console.log(result.snapshot.revision);
console.log(engine.readRange(workbook.id, added.worksheetId));
```

The revision is `2`, and `A2` contains the original string. `workbook` still describes the revision-`0` workbook with one sheet.

## Errors

The API throws `EngineError`. Check `error.code` rather than the human-readable message.

| Code                   | Meaning                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `WORKBOOK_NOT_FOUND`   | The workbook handle is not in this engine.                                                                      |
| `WORKSHEET_NOT_FOUND`  | The worksheet handle is not in the requested workbook.                                                          |
| `INVALID_INPUT`        | Invalid name, value, matrix shape, row/column edit, or preserved row count; attempted to remove the last sheet. |
| `INVALID_ADDRESS`      | A cell address, including a range endpoint, is malformed or out of bounds.                                      |
| `INVALID_RANGE`        | A range is malformed or has reversed endpoints.                                                                 |
| `READ_LIMIT_EXCEEDED`  | The requested dense read is too large.                                                                          |
| `WRITE_LIMIT_EXCEEDED` | The requested range write exceeds 1,000,000 cells.                                                              |
| `UNKNOWN_OPERATION`    | The operation kind is unsupported.                                                                              |
