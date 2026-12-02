# 引擎公开 API 契约

[English](README.md) · [文档索引](../README.zh-CN.md)

从 `@worksheet-flow/spreadsheet-engine` 导入同步、内存中的 API。源码子路径、内部存储布局不是公开契约。`capabilities` 标记工作簿/工作表快照、稀疏单元格和操作为可用；公式计算与事件尚未实现。

如果需要异步 Workflow Runtime 接口，请查看[独立的 EngineBinding 适配器](worksheet-flow-binding.zh-CN.md)。

## 创建与读取

| API                                              | 行为                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `createSpreadsheetEngine()`                      | 创建隔离的工作簿存储。工作簿和工作表 ID 是不透明的运行时句柄，不适合持久化。         |
| `createWorkbook({ worksheetName, rows }?)`       | 复制行值并返回修订号为 `0` 的单工作表快照。两个选项均可省略；默认创建空的 `Sheet1`。 |
| `getWorkbookSnapshot(workbookId)`                | 返回当前修订号、工作表尺寸，以及按行优先排序的已存储单元格。                         |
| `getCellValue(workbookId, worksheetId, address)` | 返回单元格值；未设置时返回 `null`。                                                  |
| `readRange(workbookId, worksheetId, range?)`     | 返回不可变矩形值矩阵。省略 `range` 时读取工作表的整个逻辑范围。                      |

- 值支持字符串、有限数值、布尔值和 `null`。引擎不推断类型，`'0012'`、`'42.00'`、`'=1+1'` 都是原样文本。快照中的单元格仅使用 `kind: 'value'`。
- 逻辑范围从 `A1` 开始。输入行数包含空记录（`[]`），列数取最长一行。密集读取时用 `null` 补齐较短的行。快照深度冻结、采用稀疏表示：不存储 `null`，但保留显式传入的 `''`。
- 地址为大小写不敏感的 A1 引用，边界是 `A1:XFD1048576`。范围包含两端（如 `A1` 或 `A1:B2`），起点必须在左上。逻辑范围之外、地址边界之内的单元格读出来是 `null`。每次密集读取最多 1,000,000 个值；宽度为零时每一行仍占一个配额，较大表格请分段读取。
- 工作簿随所属引擎实例存活。暂不支持关闭单个工作簿、持久化、多工作表编辑或从快照还原。

## 执行操作

`applyOperation(workbookId, operation)` 先校验再修改状态。每个操作需要 `worksheetId`，返回结果带有判别字段 `kind` 和操作后的 `snapshot`。实际改变状态的操作令工作簿修订号增加一次；失败或无变化的操作不增加修订号，旧快照也不受影响。

| `kind`            | 输入和语义                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setCellValue`    | 传入 `address` 和 `value`。非 `null` 值可扩展逻辑尺寸；写入 `null` 清空已存储值但不缩小尺寸。同值写入不改变修订号。                                                                                                           |
| `removeEmptyRows` | 可选 `preserveLeadingRows` 默认为 `0`，必须是非负安全整数。最多保护指定数量的前置行，即使它们为空。缺失、`null` 和 `''` 都算空；空格、`0`、`false` 不算。保留剩余行的顺序、字段值及原列数，向上移动地址并返回 `removedRows`。 |

WorksheetFlow 的 CSV 工作流在引擎外解码。空物理数据记录传 `[]`，表头保护行数传 `1`；导出时 Desktop 将缺失的 `null` 编为留空字段。文件读写、字节编解码、CSV 校验、预览及保存都不属于引擎职责。

## 读写单元格示例

```ts
import { createSpreadsheetEngine } from '@worksheet-flow/spreadsheet-engine';

const engine = createSpreadsheetEngine();
const workbook = engine.createWorkbook();
const [sheet] = workbook.worksheets;
if (!sheet) throw new Error('Expected the initial worksheet.');

const result = engine.applyOperation(workbook.id, {
  kind: 'setCellValue',
  worksheetId: sheet.id,
  address: 'B2',
  value: '0012',
});

console.log(result.snapshot.revision);
console.log(engine.readRange(workbook.id, sheet.id, 'A1:B2'));
```

新修订号为 `1`，`B2` 保留原始字符串。`workbook` 仍是修订号为 `0` 的空工作簿快照。

## 错误

API 抛出 `EngineError`。应用应依据 `error.code` 分支，而不是匹配可读的错误消息。

| 错误码                | 含义                                           |
| --------------------- | ---------------------------------------------- |
| `WORKBOOK_NOT_FOUND`  | 当前引擎不存在该工作簿句柄。                   |
| `WORKSHEET_NOT_FOUND` | 请求的工作簿不包含该工作表句柄。               |
| `INVALID_INPUT`       | 创建选项、行结构、单元格值或前置保护行数非法。 |
| `INVALID_ADDRESS`     | 单元格地址（含范围端点）格式不合法或越界。     |
| `INVALID_RANGE`       | 范围格式不合法或端点顺序颠倒。                 |
| `READ_LIMIT_EXCEEDED` | 请求的密集读取范围过大。                       |
| `UNKNOWN_OPERATION`   | 不支持请求的操作类型。                         |
