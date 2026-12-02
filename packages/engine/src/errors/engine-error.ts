export type EngineErrorCode =
  | 'WORKBOOK_NOT_FOUND'
  | 'WORKSHEET_NOT_FOUND'
  | 'INVALID_INPUT'
  | 'INVALID_ADDRESS'
  | 'INVALID_RANGE'
  | 'READ_LIMIT_EXCEEDED'
  | 'WRITE_LIMIT_EXCEEDED'
  | 'UNKNOWN_OPERATION';

export class EngineError extends Error {
  override readonly name = 'EngineError';

  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
  }
}
