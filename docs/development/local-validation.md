# Local Validation

[简体中文](local-validation.zh-CN.md) · [Documentation](../README.md)

## Standalone Engine

From the repository root with Node.js 22+ and pnpm 10+:

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm -C packages/engine pack --pack-destination ../../dist
```

The package tarball contains ESM and `.d.ts` output. For a consumer smoke check, run these commands in a new directory outside the workspace, replacing the archive path:

```sh
pnpm init
pnpm add /absolute/path/to/worksheet-flow-spreadsheet-engine-0.0.1.tgz
node --input-type=module -e "import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine'; console.log(createSpreadsheetEngine().createWorkbook().revision)"
```

Expected output: `0`. Only the Engine tarball is needed; the standalone check must not resolve any sibling source or Shared Contracts package. For an operation example, see [the public API contract](../contracts/README.md).

## WorksheetFlow integration

Run the [pinned adapter check](../contracts/worksheet-flow-binding.md) with the CI tarball, then use its output in the Runtime acceptance check. A successful result verifies type compatibility, the real operation result, and unchanged state on a rejected operation. This is separate from `pnpm test` and requires no changes to the Engine's dependency graph.

In bug reports, provide the commands, Node/pnpm versions, and a small value-only fixture. For artifact failures, include versions and SHA-256 values, not private tarballs or access tokens. Preserve the distinction between a passing Engine check and pending native Desktop acceptance.
