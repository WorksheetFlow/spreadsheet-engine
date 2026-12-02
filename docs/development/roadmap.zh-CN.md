# 开发路线图

[English](roadmap.md) · [文档索引](../README.zh-CN.md)

## E0 — 基础设施（已完成）

- E0-01：仓库和工具链脚手架。
- E0-02：模块边界与公开入口。

## E1 — 引擎核心（已实现）

- 已完成：用表格值创建内存工作簿、不可变稀疏快照，以及 A1 单元格和范围读写。
- 已完成：新增、改名和删除工作表，保留稳定 ID；在逻辑边界内插入和删除行列。参数校验和修订号规则见[公开 API 契约](../contracts/README.zh-CN.md)。
- 已完成：可保护表头的 `removeEmptyRows`、稳定错误码和 M5 供应商样例测试。样例恰好删除两行，保留字段文本。
- 已完成：锁定 `@worksheet-flow/contracts` v0.1 CI 制品，独立安装并[验证可选 `EngineBinding` 适配器](../contracts/worksheet-flow-binding.zh-CN.md)。独立引擎仍可在没有 Shared Contracts 的情况下构建。
- 集成状态：已通过 Runtime、Pack Loader、声明式 M5 Pack 与真实适配器的独立制品验收。装配后的 Desktop 前端测试逐字节匹配预期 CSV；macOS 原生对话框与保存验收、目标用户反馈仍待完成。
- M1 的完整验收记录由 Product 单独跟踪，不等同于 E1 的本地实现与打包验证。

## 暂缓

变更集和事件需先明确消费方契约。本阶段不包含公式计算、序列化/持久化或文件格式适配器。M5 的 CSV I/O 由 Desktop 负责，工作流编排由 Runtime 负责。
