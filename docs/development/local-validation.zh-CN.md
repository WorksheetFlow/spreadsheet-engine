# 本地验证

[English](local-validation.md) · [文档索引](../README.zh-CN.md)

## 独立引擎

使用 Node.js 22+ 和 pnpm 10+，在仓库根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm -C packages/engine pack --pack-destination ../../dist
```

生成的包包含 ESM 入口与 `.d.ts`。在工作区外新建目录，替换制品路径后进行独立消费冒烟检查：

```sh
pnpm init
pnpm add /absolute/path/to/worksheet-flow-spreadsheet-engine-0.0.1.tgz
node --input-type=module -e "import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine'; console.log(createSpreadsheetEngine().createWorkbook().revision)"
```

预期输出为 `0`。只需引擎包，不应解析到兄弟仓库源码或 Shared Contracts。操作示例见[公开 API 契约](../contracts/README.zh-CN.md)。

## WorksheetFlow 集成

使用 CI 包运行[固定制品适配器检查](../contracts/worksheet-flow-binding.zh-CN.md)，将输出交给 Runtime 验收。成功表示类型兼容、真实操作结果符合预期、拒绝的操作未改变工作簿。该项与 `pnpm test` 分开，不改变核心引擎的依赖图。

报告缺陷时提供复现命令、Node/pnpm 版本及仅含值的小样例。制品问题请附版本和 SHA-256，不要上传私有包或访问令牌。引擎验证通过不代表 Desktop 原生验收已完成。
