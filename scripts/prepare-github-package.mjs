import { copyFileSync, cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const engine = join(root, 'packages', 'engine');
const [outputDirectory, releaseTag] = process.argv.slice(2);
if (!outputDirectory || !releaseTag) {
  throw new Error('Usage: node scripts/prepare-github-package.mjs <new-directory> <vX.Y.Z[-pre]>');
}

const [, baseVersion, prerelease] =
  /^v((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(
    releaseTag,
  ) ?? [];
if (!baseVersion || prerelease?.split('.').some((part) => /^0\d+$/.test(part))) {
  throw new Error('Expected a release tag like v0.0.1 or v0.0.1-alpha.1.');
}

const version = releaseTag.slice(1);
const {
  version: packageVersion,
  exports,
  type,
  sideEffects,
} = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8'));
if (packageVersion !== baseVersion && packageVersion !== version) {
  throw new Error(
    `Release tag ${releaseTag} does not match Engine package version ${packageVersion}.`,
  );
}

for (const entrypoint of [exports['.'].import, exports['.'].types]) {
  if (!statSync(join(engine, entrypoint), { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Build the Engine before packaging: ${entrypoint} is missing.`);
  }
}

const output = resolve(outputDirectory);
mkdirSync(output);
cpSync(join(engine, 'dist'), join(output, 'dist'), { recursive: true });
copyFileSync(join(root, 'LICENSE'), join(output, 'LICENSE'));
const manifest = {
  name: '@worksheetflow/spreadsheet-engine',
  version,
  description: 'Standalone TypeScript spreadsheet engine for WorksheetFlow',
  license: 'MIT',
  repository: {
    type: 'git',
    url: 'git+https://github.com/WorksheetFlow/spreadsheet-engine.git',
    directory: 'packages/engine',
  },
  engines: { node: '>=22.0.0' },
  type,
  sideEffects,
  exports,
  files: ['dist', 'LICENSE'],
  publishConfig: { registry: 'https://npm.pkg.github.com', tag: prerelease ? 'next' : 'latest' },
};
writeFileSync(join(output, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
  flag: 'wx',
});
