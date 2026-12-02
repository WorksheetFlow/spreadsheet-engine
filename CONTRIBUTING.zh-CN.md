# 贡献指南

[English](CONTRIBUTING.md)

1. 较大的变更请先新建或关联 Issue。
2. 引擎代码不得依赖 UI 或平台能力。
3. 为行为变更与缺陷修复补充测试。
4. 保持 PR 小而聚焦，新增依赖时说明原因。
5. 提交前运行 `pnpm test`、`pnpm typecheck`、`pnpm lint` 和 `pnpm build`。
6. 公开行为与安装说明变更时，同步更新中英文文档。制品检查见[本地验证](docs/development/local-validation.zh-CN.md)。

提交前缀：`feat:`、`fix:`、`refactor:`、`test:`、`docs:`、`chore:`。
