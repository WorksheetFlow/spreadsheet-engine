import { createSpreadsheetEngine } from '../packages/engine/src/index.js';

const engine = createSpreadsheetEngine();
const workbook = engine.createWorkbook({
  worksheetName: 'Suppliers',
  rows: [
    ['Supplier', 'Invoice'],
    ['', ''],
    ['North, Inc.', '0012'],
  ],
});
const [worksheet] = workbook.worksheets;
if (!worksheet) throw new Error('Expected the initial worksheet.');

const result = engine.applyOperation(workbook.id, {
  kind: 'removeEmptyRows',
  worksheetId: worksheet.id,
  preserveLeadingRows: 1,
});

if (result.kind === 'removeEmptyRows') console.log(result.removedRows);
console.log(engine.readRange(workbook.id, worksheet.id));
