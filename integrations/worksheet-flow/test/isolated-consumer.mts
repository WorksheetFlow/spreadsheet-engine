import type { EngineBinding, EngineOperationRequest } from '@worksheet-flow/contracts';
import { createSpreadsheetEngine, EngineError } from '@worksheet-flow/spreadsheet-engine';
import type { EngineErrorCode } from '@worksheet-flow/spreadsheet-engine';
import { createEngineBinding } from '@worksheet-flow/spreadsheet-engine-binding';
import { expectedRemovedRows, expectedRows, inputRows } from './remove-empty-rows.mjs';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function assertRejected(
  binding: EngineBinding,
  request: EngineOperationRequest,
  code: EngineErrorCode,
) {
  try {
    await binding.invoke(request);
  } catch (error) {
    assert(error instanceof EngineError && error.code === code, `Expected rejection ${code}.`);
    return;
  }
  throw new Error(`Expected rejection ${code}.`);
}

const engine = createSpreadsheetEngine();
const adapter = createEngineBinding(engine);
const binding: EngineBinding = adapter;
const initial = engine.createWorkbook({ rows: inputRows });
const workbook = adapter.registerWorkbook(initial.id);
const request = { name: 'removeEmptyRows', workbook, parameters: { preserveLeadingRows: 1 } };
assert(
  binding.capabilities.operations && binding.capabilities.workbookSnapshots,
  'Wrong capability flags.',
);
assert(binding.openWorkbook === undefined, 'The adapter must not read files.');
assert(adapter.registerWorkbook(initial.id) === workbook, 'Registration was not stable.');
await assertRejected(createEngineBinding(engine), request, 'WORKBOOK_NOT_FOUND');
await assertRejected(binding, { ...request, name: 'unknown' }, 'UNKNOWN_OPERATION');
for (const parameters of [
  { preserveLeadingRows: '1' },
  { preserveLeadingRows: -1 },
  { preserveLeadingRows: 0.5 },
  { preserveLeadingRow: 1 },
]) {
  await assertRejected(binding, { ...request, parameters }, 'INVALID_INPUT');
}
assert(engine.getWorkbookSnapshot(initial.id).revision === 0, 'Rejections changed the workbook.');

const response = await binding.invoke(request);
const snapshot = engine.getWorkbookSnapshot(initial.id);
const [worksheet] = snapshot.worksheets;
assert(worksheet, 'Result worksheet is missing.');
assert(response.workbook === workbook, 'The workflow workbook reference changed.');
assert(
  JSON.stringify(response.value) ===
    JSON.stringify({ kind: 'removeEmptyRows', snapshot, removedRows: expectedRemovedRows }),
  'Unexpected operation result or snapshot.',
);
assert(
  snapshot.revision === 1 && worksheet.rowCount === 4 && worksheet.columnCount === 3,
  'Unexpected dimensions or revision.',
);
assert(
  JSON.stringify(engine.readRange(snapshot.id, worksheet.id)) === JSON.stringify(expectedRows),
  'The fixture field text or row order changed.',
);
assert(
  (await adapter.invoke(request)).value.removedRows === 0,
  'Repeated cleanup was not a no-op.',
);

const blankHeader = engine.createWorkbook({ rows: [[''], [], ['record']] });
const blankHeaderRef = adapter.registerWorkbook(blankHeader.id);
const protectedHeader = await adapter.invoke({ ...request, workbook: blankHeaderRef });
assert(
  protectedHeader.value.removedRows === 1,
  'An explicitly protected blank header was removed.',
);
const noProtection = await adapter.invoke({ name: request.name, workbook: blankHeaderRef });
assert(
  noProtection.value.removedRows === 1,
  'Omitted parameters did not default to no protection.',
);

const added = engine.applyOperation(initial.id, {
  kind: 'addWorksheet',
  name: 'Notes',
  rows: [[''], [], ['Untouched']],
});
assert(added.kind === 'addWorksheet', 'Expected the new worksheet ID from the packaged engine.');
try {
  adapter.registerWorkbook(initial.id);
  throw new Error('Multi-sheet registration was accepted.');
} catch (error) {
  assert(
    error instanceof EngineError && error.code === 'INVALID_INPUT',
    'Wrong registration error.',
  );
}
const scoped = await adapter.invoke(request);
assert(
  scoped.value.removedRows === 0,
  'A registered operation must still target its original sheet.',
);
assert(scoped.value.snapshot.worksheets[1]?.rowCount === 3, 'Another worksheet was changed.');
engine.applyOperation(initial.id, { kind: 'removeWorksheet', worksheetId: worksheet.id });
await assertRejected(binding, request, 'WORKSHEET_NOT_FOUND');
