# WorksheetFlow EngineBinding

[简体中文](worksheet-flow-binding.zh-CN.md) · [Documentation](../README.md)

`@worksheet-flow/spreadsheet-engine-binding` is the optional adapter for injecting the Engine into WorksheetFlow Runtime. It depends on the Engine's public facade and uses `@worksheet-flow/contracts` for types only. The standalone Engine has no dependency on either this adapter or Shared Contracts.

## Build and verify from pinned artifacts

The [artifact pin](../../integrations/worksheet-flow/contracts-artifact.json) records the Contracts package version, producer commit, GitHub Actions run and artifact IDs, archive digest, and `.tgz` SHA-256. Obtain the pinned tarball from the successful producer run. The repository is private, so download requires authenticated access; nobody needs that access to build the standalone Engine.

```sh
gh run download 46608918067 --repo WorksheetFlow/worksheet-flow --name worksheet-flow-contracts --dir dist/contracts
pnpm test:engine-binding dist/contracts/worksheet-flow-contracts-0.1.0.tgz dist/worksheet-flow-binding
```

The check rejects a mismatched `.tgz` before installation, builds and packs the Engine, and compiles the adapter against those two installed artifacts. It then typechecks and runs a separate consumer installed from all three tarballs. The consumer invokes the real adapter through `EngineBinding`, checks that the M5 supplier fixture removes two rows with its field text and order intact, and verifies that rejected calls do not mutate the workbook. The optional second argument saves the two verified tarballs and `engine-binding-evidence.json` with their package versions, SHA-256, producing Git commit, checkout status, and Contracts pin. Keep this evidence alongside the tarballs for Runtime handoff. It does not copy the private Contracts artifact.

Do not substitute a local build of the same Contracts version. If the CI artifact expires, use a retained copy with the pinned SHA-256 or deliberately update the pin from another verified producer run.

## Use from the composition root

In a TypeScript consumer, install the pinned Contracts tarball and both verified Engine and adapter tarballs. Decode any input file before calling the Engine, then register its workbook ID with the adapter:

```ts
import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine';
import { createEngineBinding } from '@worksheet-flow/spreadsheet-engine-binding';

const engine = createSpreadsheetEngine();
const initial = engine.createWorkbook({ rows: [['Invoice'], [], ['0012']] });
const binding = createEngineBinding(engine);
const workbook = binding.registerWorkbook(initial.id);

const { value } = await binding.invoke({
  name: 'removeEmptyRows',
  workbook,
  parameters: { preserveLeadingRows: 1 },
});
```

- Pass `binding` to Runtime as `EngineBinding` and `workbook` as its opaque `WorkbookRef`. Registration accepts existing one-sheet workbooks only. The adapter does not implement `openWorkbook` or access files.
- The only supported workflow operation name is `removeEmptyRows`. Its optional `preserveLeadingRows` parameter defaults to `0` and must be a non-negative safe integer. Set it to `1` for a CSV header; unknown parameters are rejected.
- The response echoes `workbook`, and `value` contains `{ kind: 'removeEmptyRows', snapshot, removedRows }`. Invocations through the base `EngineBinding` type see `value` as `unknown`; narrow it before consuming it. Failures reject with `EngineError` and leave the workbook unchanged.

Registration requires exactly one worksheet. The reference stays bound to that worksheet ID even if sheets are later added or renamed. Removing the bound sheet makes invocations fail with `WORKSHEET_NOT_FOUND`; no operation is redirected to another sheet. The adapter does not expose the Engine's range, worksheet, or row/column operations.

The verified M5 Pack and Runtime use this adapter without importing Engine internals. See the [Runtime handoff](../../../worksheet-flow/docs/m5-workflow-handoff.md) for their artifact command, and [Desktop staging](../../../worksheet-flow-desktop/docs/m5-csv.md) for the native composition steps. These links assume adjacent repositories.
