# Contributing

[简体中文](CONTRIBUTING.zh-CN.md)

1. Open or link an issue before making substantial changes.
2. Keep engine code UI- and platform-independent.
3. Add tests for behavior changes and bug fixes.
4. Use small, focused pull requests.
5. Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` before opening a PR.
6. Avoid introducing dependencies without explaining the need in the PR.
7. Update both language versions of public behavior and setup documentation in the same change. See [local validation](docs/development/local-validation.md) for artifact checks.

Commit prefixes: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`.
