import { execFileSync } from 'node:child_process';
import { log } from 'node:console';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const integration = join(root, 'integrations', 'worksheet-flow');
const pin = JSON.parse(readFileSync(join(integration, 'contracts-artifact.json'), 'utf8'));
const [contractsPath, outputDirectory] = process.argv.slice(2);
const pnpm = process.env.npm_execpath;
if (!contractsPath || !pnpm) {
  throw new Error('Usage: pnpm test:engine-binding <contracts.tgz> [output-directory]');
}

const contracts = readFileSync(resolve(contractsPath));
if (createHash('sha256').update(contracts).digest('hex') !== pin.sha256) {
  throw new Error(`Contracts tarball SHA-256 does not match CI run ${pin.runId}.`);
}

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

const source = outputDirectory
  ? {
      repository: 'WorksheetFlow/spreadsheet-engine',
      commit: git(['rev-parse', 'HEAD']),
      dirty: Boolean(git(['status', '--porcelain'])),
    }
  : undefined;
const typescript = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const typecheckFlags = [
  '--strict',
  '--exactOptionalPropertyTypes',
  '--noUncheckedIndexedAccess',
  '--verbatimModuleSyntax',
  '--target',
  'ES2022',
  '--module',
  'NodeNext',
];
const tempParent = realpathSync(tmpdir());
const prefix = 'worksheet-flow-engine-binding-';
const temp = mkdtempSync(join(tempParent, prefix));
const artifacts = join(temp, 'artifacts');

function run(args, cwd) {
  execFileSync(process.execPath, args, { cwd, stdio: 'inherit' });
}

function pack(cwd) {
  const before = new Set(readdirSync(artifacts));
  run([pnpm, 'pack', '--pack-destination', artifacts], cwd);
  const added = readdirSync(artifacts).filter((name) => name.endsWith('.tgz') && !before.has(name));
  if (added.length !== 1) throw new Error('Expected one new package tarball.');
  return added[0];
}

function install(name, dependencies) {
  const directory = join(temp, name);
  mkdirSync(directory);
  writeFileSync(
    join(directory, 'package.json'),
    JSON.stringify({ name, private: true, type: 'module', dependencies }),
  );
  run([pnpm, 'install', '--offline', '--ignore-scripts', '--strict-peer-dependencies'], directory);
  return directory;
}

function removeTempDirectory() {
  const actual = realpathSync(temp);
  if (dirname(actual) !== tempParent || !basename(actual).startsWith(prefix)) {
    throw new Error(`Refusing to remove unexpected path: ${actual}`);
  }
  rmSync(actual, { recursive: true });
}

try {
  mkdirSync(artifacts);
  writeFileSync(join(artifacts, pin.fileName), contracts);
  run([pnpm, 'build'], root);
  const engineArchive = pack(join(root, 'packages', 'engine'));
  const dependencies = {
    [pin.packageName]: `file:../artifacts/${pin.fileName}`,
    '@worksheet-flow/spreadsheet-engine': `file:../artifacts/${engineArchive}`,
  };
  const builder = install('binding-builder', dependencies);
  const adapter = join(builder, 'adapter');
  mkdirSync(join(adapter, 'src'), { recursive: true });
  copyFileSync(join(integration, 'package.json'), join(adapter, 'package.json'));
  copyFileSync(join(integration, 'src', 'index.ts'), join(adapter, 'src', 'index.ts'));
  run(
    [typescript, ...typecheckFlags, '--declaration', '--outDir', 'dist', 'src/index.ts'],
    adapter,
  );
  const adapterArchive = pack(adapter);

  const consumer = install('binding-consumer', {
    ...dependencies,
    '@worksheet-flow/spreadsheet-engine-binding': `file:../artifacts/${adapterArchive}`,
  });
  copyFileSync(join(integration, 'test', 'isolated-consumer.mts'), join(consumer, 'consumer.mts'));
  copyFileSync(
    join(root, 'tests', 'fixtures', 'remove-empty-rows.mts'),
    join(consumer, 'remove-empty-rows.mts'),
  );
  run([typescript, ...typecheckFlags, 'consumer.mts'], consumer);
  run(['consumer.mjs'], consumer);

  if (outputDirectory) {
    const destination = resolve(outputDirectory);
    mkdirSync(destination, { recursive: true });
    const packages = {};
    for (const [directory, file] of [
      [join(root, 'packages', 'engine'), engineArchive],
      [adapter, adapterArchive],
    ]) {
      const { name, version } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
      const bytes = readFileSync(join(artifacts, file));
      writeFileSync(join(destination, file), bytes);
      packages[name] = { version, file, sha256: createHash('sha256').update(bytes).digest('hex') };
    }
    const evidence = {
      schemaVersion: 1,
      verifiedBy: 'spreadsheet-engine:test:engine-binding',
      contractsSha256: pin.sha256,
      source,
      packages,
    };
    writeFileSync(
      join(destination, 'engine-binding-evidence.json'),
      `${JSON.stringify(evidence, null, 2)}\n`,
    );
  }
  log(`EngineBinding verified with ${pin.packageName}@${pin.version} (CI run ${pin.runId}).`);
} finally {
  removeTempDirectory();
}
