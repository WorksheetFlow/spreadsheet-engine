# GitHub Packages 发布与安装

[English](github-packages.md) · [文档索引](../README.zh-CN.md)

## 发布

[GitHub Packages 工作流](../../.github/workflows/github-packages.yml)把独立引擎以 `@worksheetflow/spreadsheet-engine` 发布到 `https://npm.pkg.github.com`。npm scope 必须与小写的 GitHub 组织名匹配；原工作区包 `@worksheet-flow/spreadsheet-engine` 仍为私有，名称不变。Contracts 与可选 EngineBinding 继续走[固定制品流程](../contracts/worksheet-flow-binding.zh-CN.md)，本工作流不发布或修改这两个包。

1. 在 `packages/engine/package.json` 设置目标版本，将包含工作流及发布代码的提交推送至 `WorksheetFlow/spreadsheet-engine`。
2. 推送匹配的稳定版标签，例如 `git tag v0.0.1` 后执行 `git push origin v0.0.1`。标签必须与包版本一致；分支推送和 PR 不发布。每次发布使用新版本号。
3. 发布任务校验、构建并用仓库的 `GITHUB_TOKEN`（`packages: write`）发布；后续任务用 `packages: read` 在全新消费项目中安装确切版本并导入引擎。无需单独配置发布 PAT。

也可通过 **Actions → GitHub Packages → Run workflow** 输入已发布版本，单独复跑安装检查而不发布。组织必须允许创建包。首次发布后，先核对包的可见性及仓库授权，再向消费方开放。

## 本地安装

目标版本发布后，使用有 `read:packages` 权限、且能访问该包的 classic PAT 登录。如组织要求 SSO，请先授权该令牌。在命令提示输入密码时提供令牌，不要把令牌提交进 `.npmrc` 或放在命令行参数中。

```sh
npm login --scope=@worksheetflow --registry=https://npm.pkg.github.com --auth-type=legacy
npm install --save-exact @worksheetflow/spreadsheet-engine@0.0.1
```

从 Registry 安装时，导入名用 `@worksheetflow/spreadsheet-engine`，不是工作区包名。将 `0.0.1` 换成所需的确切版本。

## 在其他仓库的 Actions 中安装

在包设置的 **Manage Actions access** 为消费仓库授予 **Read** 权限。添加固定版本的依赖并提交消费方的锁文件，然后按以下方式配置安装任务：

```yaml
permissions:
  contents: read
  packages: read
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
      registry-url: https://npm.pkg.github.com
      scope: '@worksheetflow'
  - run: npm ci
    env:
      NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

pnpm 消费方需先设置 pnpm，再使用 `pnpm install --frozen-lockfile`，Registry scope 和令牌配置相同。
