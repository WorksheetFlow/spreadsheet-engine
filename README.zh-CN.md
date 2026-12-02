# Spreadsheet Engine（简体中文）

[English](README.md) · [文档索引](docs/README.zh-CN.md)

独立的 TypeScript 表格核心，可供 WorksheetFlow 和其他应用使用。核心包无运行时依赖，不读写文件，不依赖 UI。

## 当前能力

E1 引擎核心支持内存多工作表工作簿、不可变快照、A1 单元格和范围读写、工作表管理、行列插删，以及保留表头的空行删除。可选的 WorksheetFlow 适配器仍独立打包，且只暴露 CSV 清理操作。引擎不执行公式，也不负责 CSV/XLSX 读写。

## 环境与验证

需要 Node.js 22+、pnpm 10+。可通过 Corepack 启用项目指定版本：

```sh
corepack enable
corepack prepare pnpm@10.10.0 --activate
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm test:watch` 用于监听测试；`pnpm format` 和 `pnpm format:check` 分别用于格式化和检查。`pnpm test:engine-binding` 单独验证可选适配器，需要固定的 Contracts 制品。

## 快速上手

在本仓库构建并打包，在消费项目中安装生成的 `.tgz`。如需发布标签版或从 Registry 安装 `@worksheetflow/spreadsheet-engine`，见 [GitHub Packages 指南](docs/development/github-packages.zh-CN.md)：

```sh
pnpm build
pnpm -C packages/engine pack --pack-destination ../../dist
```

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

if (result.kind === 'removeEmptyRows') console.log(result.removedRows);
console.log(engine.readRange(workbook.id, sheet.id));
```

上例删除一行，保留表头和文本 `0012`。更多说明见[公开 API 契约](docs/contracts/README.zh-CN.md)、[仓库内示例](examples/basic-usage.ts)和[本地验证指南](docs/development/local-validation.zh-CN.md)。

## 模块与集成

引擎源码位于 `packages/engine/src`，按领域职责组织，详见[模块边界](docs/architecture/module-boundaries.zh-CN.md)和[开发路线图](docs/development/roadmap.zh-CN.md)。可选包 `@worksheet-flow/spreadsheet-engine-binding` 将引擎公开 API 接入 Workflow Runtime，按[适配器指南](docs/contracts/worksheet-flow-binding.zh-CN.md)用固定制品单独构建和验证。使用引擎核心无需安装 Shared Contracts。
