# GitHub Packages

[简体中文](github-packages.zh-CN.md) · [Documentation](../README.md)

## Publish

The [GitHub Packages workflow](../../.github/workflows/github-packages.yml) publishes the standalone Engine as `@worksheetflow/spreadsheet-engine` to `https://npm.pkg.github.com`. The npm scope must match the lowercase GitHub organization name. The original workspace package `@worksheet-flow/spreadsheet-engine` remains private and unchanged. Contracts and the optional EngineBinding still use the [pinned artifact workflow](../contracts/worksheet-flow-binding.md); this action does not publish or change those packages.

1. Set the base version in `packages/engine/package.json` and push the commit containing the workflow and release code to `WorksheetFlow/spreadsheet-engine`. Changing the root workspace `package.json` version does not affect releases.
2. Push a matching tag from that commit: `v0.0.1` publishes `0.0.1` under `latest`; `v0.0.1-alpha` or `v0.0.1-alpha.1` publishes the full prerelease version under `next` without updating `latest`. Keep the Engine package's base version at `0.0.1` for these examples. Branches and pull requests do not publish.
3. The publish job validates, builds, and publishes with its repository `GITHUB_TOKEN` (`packages: write`). The next job installs that exact version with `packages: read` and imports the Engine in a fresh consumer. No publish PAT is required.

If `packages/engine/package.json` already contains a prerelease version, the tag must match it exactly. For a GitHub Packages-only prerelease, prefer changing only the tag: M5's local artifact pipeline pins the internal Engine package to `0.0.1`.

You can also run **Actions → GitHub Packages → Run workflow** with an existing version to retry the install check without publishing. The organization must allow package creation. After the first release, review the package's visibility and repository access settings before granting access to consumers.

The tag selects the workflow and source at its own commit. Rerunning an old failed tag workflow does not pick up fixes from `main`. To leave an existing tag untouched, create a new prerelease tag such as `v0.0.1-alpha.1` on the fixed commit and push it with `git push origin v0.0.1-alpha.1`. Published versions cannot be overwritten.

## Install locally

After the selected version is published, authenticate with a classic personal access token with `read:packages` and access to the package. Authorize the token for organization SSO if required. Enter it as the password when prompted; don't commit it to `.npmrc` or pass it on the command line.

```sh
npm login --scope=@worksheetflow --registry=https://npm.pkg.github.com --auth-type=legacy
npm install --save-exact @worksheetflow/spreadsheet-engine@0.0.1
```

Import the registry package as `@worksheetflow/spreadsheet-engine`, not the workspace package name. For a prerelease, install the exact version, for example `npm install --save-exact @worksheetflow/spreadsheet-engine@0.0.1-alpha`.

## Install in another repository's Actions

In the package settings under **Manage Actions access**, grant the consuming repository **Read** access. Add the package as a pinned dependency and commit the consumer's lockfile. Configure the install job as follows:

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

For a pnpm consumer, set up pnpm and use `pnpm install --frozen-lockfile` with the same registry scope and token.
