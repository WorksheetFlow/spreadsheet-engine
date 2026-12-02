# 系统概览

[English](system-overview.md) · [文档索引](../README.zh-CN.md)

Spreadsheet Engine 是独立的 TypeScript 库，负责表格数据语义和操作，不依赖 UI 框架、桌面外壳、Workflow 定义或应用业务规则。

## 消费关系

Desktop 可使用公开 API 操作表格，并将[可选 `EngineBinding` 适配器](../contracts/worksheet-flow-binding.zh-CN.md)注入 Runtime。Runtime 不导入引擎内部实现。Desktop 负责 CSV 编解码；引擎只处理单元格值与工作簿句柄。

## 当前实现

引擎门面管理内存工作簿。工作表模型保存稀疏单元格值和逻辑尺寸；操作执行器先校验写入，再协调修订号变化。消费方只接收不可变快照或范围值，见[模块边界](module-boundaries.zh-CN.md)与[公开 API 契约](../contracts/README.zh-CN.md)。

引擎实例各自持有工作簿与句柄。短生命周期任务可创建独立实例；快照和句柄不是磁盘格式。工作簿管理有序的工作表集合与共用修订号。单元格、范围写入和行列变更只影响目标工作表；公开读取不暴露可变存储。

独立引擎包无运行时依赖。可选适配器在独立消费项目中基于已安装制品构建，为 Runtime 提供异步接口，不改变引擎的同步 API。
