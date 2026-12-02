# Development Roadmap

[简体中文](roadmap.zh-CN.md) · [Documentation](../README.md)

## E0 — Foundation (done)

- E0-01: Repository and toolchain scaffold.
- E0-02: Module boundaries and public entry point.

## E1 — Engine Core (implemented)

- Done: In-memory workbooks from table values, frozen sparse snapshots, and A1 cell and range reads and writes.
- Done: Add, rename, and remove worksheets with stable IDs; insert and delete rows and columns within logical bounds. See the [public API contract](../contracts/README.md) for validation and revision rules.
- Done: `removeEmptyRows` with header protection, stable error codes, and tests for the decoded M5 supplier fixture (two rows removed; surviving field text unchanged).
- Done: Pin the `@worksheet-flow/contracts` v0.1 CI artifact and [verify the optional `EngineBinding` adapter](../contracts/worksheet-flow-binding.md) in an isolated install with the M5 fixture. The standalone Engine still builds without Shared Contracts.
- Integration: Runtime, Pack Loader, and the declarative M5 Pack pass an isolated artifact check with the real adapter. The staged Desktop frontend reproduces the expected CSV bytes. Native macOS dialog and save acceptance and target-user feedback remain open.
- The wider M1 acceptance record is tracked in Product separately from local E1 implementation and package verification.

## Deferred

Change sets and events need consumer contracts first. Formula evaluation, serialization/persistence, and file-format adapters are not part of this slice. Desktop owns CSV I/O and Runtime owns workflow orchestration for the M5 flow.
