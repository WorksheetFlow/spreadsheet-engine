# Development Roadmap

[简体中文](roadmap.zh-CN.md) · [Documentation](../README.md)

## E0 — Foundation (done)

- E0-01: Repository and toolchain scaffold.
- E0-02: Module boundaries and public entry point.

## E1 — Engine Core (M1, in progress)

- Done: One-sheet workbooks from table values, frozen sparse snapshots, A1 cell and range reads, and a typed cell write operation.
- Done: `removeEmptyRows` with header protection, stable error codes, and tests for the decoded M5 supplier fixture (two rows removed; surviving field text unchanged).
- Done: Pin the `@worksheet-flow/contracts` v0.1 CI artifact and [verify the optional `EngineBinding` adapter](../contracts/worksheet-flow-binding.md) in an isolated install with the M5 fixture. The standalone Engine still builds without Shared Contracts.
- Integration: Runtime, Pack Loader, and the declarative M5 Pack pass an isolated artifact check with the real adapter. The staged Desktop frontend reproduces the expected CSV bytes. Native macOS dialog and save acceptance and target-user feedback remain open.
- Remaining core work: range writes, worksheet lifecycle, and general row/column operations. Add change sets and events when their consumer contracts are defined.

## Deferred

Formula evaluation, serialization/persistence, and file-format adapters are not part of this slice. Desktop owns CSV I/O and Runtime owns workflow orchestration for the M5 flow.
