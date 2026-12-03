# WorksheetFlow EngineBinding 集成

[English](worksheet-flow-binding.md) · [文档索引](../README.zh-CN.md)

可选包 `@worksheet-flow/spreadsheet-engine-binding` 用于将引擎注入 WorksheetFlow Runtime。它只依赖引擎公开门面，并仅为类型检查引用 `@worksheet-flow/contracts`。独立引擎不依赖适配器或 Shared Contracts。

## 用固定制品构建与验证

[制品锁定记录](../../integrations/worksheet-flow/contracts-artifact.json)包含 Contracts 版本、生产提交、GitHub Actions run ID 与制品 ID、归档摘要和 `.tgz` 的 SHA-256。请从成功的 CI 运行获取锁定包；仓库是私有的，下载需要授权访问。构建引擎核心无需此权限。

```sh
gh run download 46608918067 --repo WorksheetFlow/worksheet-flow --name worksheet-flow-contracts --dir dist/contracts
pnpm test:engine-binding dist/contracts/worksheet-flow-contracts-0.1.0.tgz dist/worksheet-flow-binding
```

验收先拒绝摘要不符的 `.tgz`，再构建并打包引擎，在独立目录安装两份制品后编译适配器。第二个独立项目安装三份包，通过真实 `EngineBinding` 执行供应商样例，验证恰好删除两行、保留字段文本与顺序，并确认被拒绝的调用不改变工作簿。可选的第二个参数指定输出目录，保存两个已验证的 tarball 和 `engine-binding-evidence.json`，记录版本、SHA-256、Git 提交、工作区状态和固定的 Contracts 摘要。向 Runtime 交接时保留同次运行的凭据和 tarball；此处不复制私有 Contracts 制品。

不要以同版本的本地构建替换 CI 制品。归档过期后，使用保留的、与 SHA-256 一致的副本，或从另一次已验证的 CI 运行更新锁定记录。

## 在组合根使用

TypeScript 消费项目安装锁定的 Contracts 包及验证后的引擎、适配器包。文件由宿主先解码，再用适配器注册已有工作簿 ID：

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

- 将 `binding` 作为 `EngineBinding` 注入 Runtime，使用不透明的 `WorkbookRef` 执行。适配器只注册已有的单工作表工作簿，不提供 `openWorkbook`，也不读写文件。
- 工作流仅支持 `removeEmptyRows`。`preserveLeadingRows` 可省略，默认 `0`，必须是非负安全整数。CSV 有表头时传 `1`；未知参数会被拒绝。
- 响应回传 `workbook`，`value` 为 `{ kind: 'removeEmptyRows', snapshot, removedRows }`。通过基础 `EngineBinding` 调用时，`value` 的类型是 `unknown`，消费前须做类型检查。失败通过 `EngineError` 拒绝，且不修改工作簿。

注册时工作簿必须恰好有一张工作表。之后新增工作表或改名，不会改变引用绑定的工作表 ID。删除绑定的工作表后，调用将以 `WORKSHEET_NOT_FOUND` 失败，不会转到其他工作表。适配器不暴露引擎的范围、工作表或行列操作。

M5 Pack 和 Runtime 已使用真实适配器验证，不访问引擎内部。相邻仓库的[运行时交接文档](../../../worksheet-flow/docs/m5-workflow-handoff.md)记录制品命令，[Desktop 装配说明](../../../worksheet-flow-desktop/docs/m5-csv.md)记录原生组合步骤。
