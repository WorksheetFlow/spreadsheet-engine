import { copyFileSync, cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const engine = join(root, 'packages', 'engine');
const [outputDirectory, releaseTag] = process.argv.slice(2);
if (!outputDirectory || !releaseTag) {
  throw new Error('Usage: node scripts/prepare-github-package.mjs <new-directory> <vX.Y.Z>');
}

const { version, exports, type, sideEffects } = JSON.parse(
  readFileSync(join(engine, 'package.json'), 'utf8'),
);
if (
  typeof version !== 'string' ||
  !/^\d+\.\d+\.\d+$/.test(version) ||
  releaseTag !== `v${version}`
) {
  throw new Error(`Release tag must be v${version} to match the Engine package version.`);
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
  publishConfig: { registry: 'https://npm.pkg.github.com' },
};
writeFileSync(join(output, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
  flag: 'wx',
});
