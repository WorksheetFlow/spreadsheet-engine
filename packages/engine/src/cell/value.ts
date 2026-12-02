import { EngineError } from '../errors/engine-error.js';
import type { CellValue } from '../types/public.js';

export type StoredCellValue = Exclude<CellValue, null>;

export function assertCellValue(value: unknown): asserts value is CellValue {
  if (
    value !== null &&
    typeof value !== 'string' &&
    typeof value !== 'boolean' &&
    !(typeof value === 'number' && Number.isFinite(value))
  ) {
    throw new EngineError(
      'INVALID_INPUT',
      'Cells must contain strings, finite numbers, booleans or null.',
    );
  }
}
