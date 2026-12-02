# Changelog

[简体中文](CHANGELOG.zh-CN.md)

All notable changes will be documented here.

## Unreleased

- Initial repository scaffold.
- Added in-memory workbooks, immutable sparse snapshots, A1 cell and range reads, and cell writes.
- Added empty-row removal with leading-row protection, a removal count, and M5 fixture coverage.
- Documented public API semantics, structured errors, and the remaining M1 integration work.
- Added a separately packaged Workflow `EngineBinding`, pinned Contracts CI artifact, and isolated type and runtime checks for the real adapter.
- Added a bilingual documentation index, API and integration guides, and standalone validation instructions.
- Completed E1 with atomic range writes, worksheet add/rename/remove, and sparse row/column insertion and deletion. The optional M5 binding remains scoped to its registered worksheet.
- Added tag-based GitHub Packages publication and installation smoke checks for the standalone Engine.
