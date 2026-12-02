# System Overview

[简体中文](system-overview.zh-CN.md) · [Documentation](../README.md)

Spreadsheet Engine is a standalone TypeScript library that owns spreadsheet data semantics and operations. It must remain independent of UI frameworks, desktop shells, Workflow definitions, and application-specific business rules.

## Consumer relationship

Desktop can use the public Engine facade for spreadsheet operations and inject the [optional `EngineBinding` adapter](../contracts/worksheet-flow-binding.md) into Runtime. Runtime does not import Engine implementation modules. Desktop owns CSV decoding/encoding, while the Engine works only with cell values and workbook handles.

## Current implementation

The Engine facade holds in-memory workbooks. The worksheet model stores sparse cell values and logical dimensions. The operation executor validates writes and coordinates revision changes; consumers only receive immutable snapshots or range values. See [module boundaries](module-boundaries.md) and the [public API contract](../contracts/README.md).

Each Engine instance owns its workbooks and handles. Create a new instance to isolate a short-lived task; workbook handles and snapshots are not a disk format. Workbooks own ordered worksheet membership and a shared revision. Cell, range, and row/column edits affect only their target worksheet. Public reads never expose mutable storage.

The standalone package has no runtime dependencies. The optional adapter is built from installed package artifacts in a separate consumer; it adds an asynchronous port without changing the Engine's synchronous API.
