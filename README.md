# Spreadsheet Engine

[简体中文](README.zh-CN.md) · [Documentation](docs/README.md)

A standalone TypeScript spreadsheet core for WorksheetFlow and other consumers. It has no runtime dependencies and does not read files or depend on a UI.

## Status

The first M1 engine slice is available: create a one-sheet workbook from table values, read immutable snapshots or A1 ranges, write a cell, and remove empty rows while preserving headers. The optional WorksheetFlow adapter is separate from the core. Formula evaluation and CSV/XLSX I/O are not supported by the Engine.

## Prerequisites

- Node.js 22+
- pnpm 10+

Enable pnpm through Corepack if needed:

```sh
corepack enable
corepack prepare pnpm@10.10.0 --activate
```

## Setup

```sh
pnpm install
```

## Scripts

- `pnpm build` — build the Engine package
- `pnpm test` — run tests
- `pnpm test:engine-binding` — verify the optional adapter against the pinned Contracts artifact
- `pnpm test:watch` — watch tests
- `pnpm typecheck` — TypeScript checks
- `pnpm lint` — lint source and configuration
- `pnpm format` — format files
- `pnpm format:check` — check formatting

## Module layout

The Engine source is organized by domain responsibility under `packages/engine/src`. See the [module boundaries](docs/architecture/module-boundaries.md) and the [development roadmap](docs/development/roadmap.md).

## Quick start

Build and pack from this repository:

```sh
pnpm build
pnpm -C packages/engine pack --pack-destination ../../dist
```

Install the resulting `.tgz` in the consumer (the package is not published to npm), then import from `@worksheet-flow/spreadsheet-engine`. See the [source example](examples/basic-usage.ts) and the [local validation guide](docs/development/local-validation.md) for a standalone run.

```ts
import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine';

const engine = createSpreadsheetEngine();
const workbook = engine.createWorkbook({
  rows: [
    ['Supplier', 'Invoice'],
    ['', ''],
    ['North, Inc.', '0012'],
  ],
});
const [sheet] = workbook.worksheets;
if (!sheet) throw new Error('Expected the initial worksheet.');

const result = engine.applyOperation(workbook.id, {
  kind: 'removeEmptyRows',
  worksheetId: sheet.id,
  preserveLeadingRows: 1,
});

if (result.kind === 'removeEmptyRows') console.log(result.removedRows); // 1
console.log(engine.readRange(workbook.id, sheet.id));
```

See the [public API contract](docs/contracts/README.md) for empty-row semantics, revisions, bounds, and error codes.

## WorksheetFlow integration

The optional `@worksheet-flow/spreadsheet-engine-binding` package connects the public Engine API to Workflow Runtime. It is built and tested separately using the [pinned Shared Contracts artifact](docs/contracts/worksheet-flow-binding.md). Building or using the standalone Engine does not require that artifact.
