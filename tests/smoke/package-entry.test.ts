import { describe, expect, it } from 'vitest';
import { createSpreadsheetEngine, ENGINE_PACKAGE_STATUS } from '../../packages/engine/src/index.js';

describe('Engine package smoke test', () => {
  it('exports the package entry point', () => {
    expect(ENGINE_PACKAGE_STATUS).toBe('foundation');
    expect(createSpreadsheetEngine().capabilities).toEqual({
      workbookSnapshots: true,
      worksheetSnapshots: true,
      sparseCells: true,
      formulas: false,
      operations: true,
      events: false,
    });
  });
});
