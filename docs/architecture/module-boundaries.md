# Engine Module Boundaries (E0-02)

[简体中文](module-boundaries.zh-CN.md) · [Documentation](../README.md)

## 1. Principles

- **Single ownership:** each domain concept has one owning module.
- **Public facade:** consumers import only from the package public entry point; internal paths are not API.
- **Mutation control:** state changes must go through the Operation layer, not direct writes from consumers.
- **Snapshot reads:** public read APIs return immutable snapshots/value objects, not mutable internal references.
- **Dependency direction:** foundational types are at the bottom; orchestration at the top.
- **Runtime neutrality:** no React, Tauri, Electron, browser DOM, Node filesystem, or OS-specific imports in core.
- **No workflow awareness:** Engine does not define Pack, Workflow, Task, progress, or business validation concepts.

## 2. Module ownership

| Module       | Owns                                                                              | Does not own                                             |
| ------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `types`      | shared primitive types, branded IDs, value unions                                 | domain behavior, storage                                 |
| `errors`     | stable error codes, error shape, error factories                                  | UI error presentation, retry policy                      |
| `cell`       | cell content/value/formula representation and cell invariants                     | range traversal, sheet layout, formula evaluation policy |
| `range`      | address parsing, normalization, bounds, range shape                               | workbook mutation, formula evaluation                    |
| `worksheet`  | sheet identity/name, sheet-level model and lookup delegation                      | workbook-wide lifecycle, operation orchestration         |
| `workbook`   | workbook identity, revision, sheet collection, snapshot assembly                  | operation execution implementation, IO persistence       |
| `operations` | operation contracts, validation/execution dispatch, atomic mutation orchestration | workflow/task semantics, UI commands                     |
| `api`        | public facade and supported capability reporting                                  | internal model details, consumer-specific adapters       |

`changes`, `calculation`, and `events` are planned modules, not current APIs. They will own change sets, calculation state/results, and in-process subscriptions respectively, not audit persistence, task-specific decisions, or cross-process transport.

## 3. Dependency direction

Current direction: `api` → `operations` and domain model; `operations` → `workbook` / `worksheet` / `cell` / `range`. The model never calls back into the facade or executor.

All modules may depend on shared foundational types/errors as needed, but foundational modules must not import orchestration modules.

## 4. Ownership and mutation

- Workbook is the owner of workbook-wide sheet membership and revision state.
- Worksheet owns sheet-local structure and sparse cell storage.
- Cell owns its content representation and local invariants.
- Range is a validated address/coordinate abstraction; it does not own cell data.
- Operation Executor is the only public mutation pathway and coordinates commits.
- A successful operation that changes state advances the revision; rejections and no-ops do not. Change sets and calculation state are not emitted in this slice.

## 5. Public vs internal modules

Only symbols explicitly exported from `packages/engine/src/index.ts` are public. Internal modules can be reorganized without semver guarantees until deliberately exposed. Keep the public entry point focused on the documented contract.

## 6. Contract boundaries for WorksheetFlow

WorksheetFlow may rely on the [public facade](../contracts/README.md), snapshots, typed operations and results, error codes, and capability flags. Change sets, calculation results, and events are reserved for future contracts.

WorksheetFlow must not rely on:

- internal mutable maps/arrays
- private storage layout
- implementation-specific class constructors
- undocumented source paths
- mutation methods that bypass the Operation Executor

The [optional `EngineBinding` package](../contracts/worksheet-flow-binding.md) maps workflow-facing calls to public Engine operations and uses the pinned Shared Contracts artifact for types only. Engine code must not import the adapter or any Runtime, Pack, or Desktop implementation modules.

## 7. Deferred decisions

The following are intentionally not finalized by E0-02:

- formula dependency graph architecture
- full undo/redo and operation inverse representation
- transaction grouping across multiple operations
- workbook serialization format
- XLSX/CSV adapter package boundaries
- worker/thread calculation model
- persistence and autosave architecture
- style/formatting data model
- collaboration and concurrent edits
- cell storage implementation and performance tuning
