import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { Header } from 'tar';
import { createWorkspaceDependencyExpansionBudget } from '../src/workspace-dependency-archive.js';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'lark-archive-budget-'));
const limit = { bytes: 128 * 1024, entries: 20 };
try {
  const pkg = path.join(root, 'package');
  await fs.mkdir(pkg);
  await fs.writeFile(path.join(pkg, 'small'), Buffer.alloc(12 * 1024));
  await fs.writeFile(path.join(pkg, 'large'), Buffer.alloc(256 * 1024));
  const tar = path.join(root, 'small.tgz');
  const bigTar = path.join(root, 'big.tgz');
  const wheel = path.join(root, 'small.whl');
  const bigWheel = path.join(root, 'big.whl');
  const environment = { PATH: '/usr/bin:/bin', COPYFILE_DISABLE: '1' };
  execFileSync('/usr/bin/tar', ['--format=ustar', '-czf', tar, '-C', root, 'package/small'], { env: environment });
  execFileSync('/usr/bin/tar', ['--format=ustar', '-czf', bigTar, '-C', root, 'package/large'], { env: environment });
  execFileSync('/usr/bin/zip', ['-q', wheel, 'small'], { cwd: pkg, env: environment });
  execFileSync('/usr/bin/zip', ['-q', bigWheel, 'large'], { cwd: pkg, env: environment });
  const inspect = async (file: string, ecosystem: 'npm' | 'pip', copies = 1, budget = createWorkspaceDependencyExpansionBudget(limit)) => {
    const handle = await fs.open(file, 'r');
    try { await budget.inspect(handle, (await handle.stat()).size, ecosystem, copies); }
    finally { await handle.close(); }
  };
  for (const file of [tar, bigTar, wheel, bigWheel]) assert.ok((await fs.stat(file)).size < 4096);
  await inspect(tar, 'npm');
  await inspect(wheel, 'pip');
  await assert.rejects(inspect(bigTar, 'npm'), { code: 'dependency_archive_budget_exceeded' });
  await assert.rejects(inspect(bigWheel, 'pip'), { code: 'dependency_archive_budget_exceeded' });
  await assert.rejects(inspect(tar, 'npm', 20), { code: 'dependency_archive_budget_exceeded' });
  const budget = createWorkspaceDependencyExpansionBudget({ ...limit, entries: 2 });
  await inspect(wheel, 'pip', 1, budget);
  await assert.rejects(inspect(wheel, 'pip', 1, budget), { code: 'dependency_archive_budget_exceeded' });
  const linkTar = path.join(root, 'link.tgz');
  await fs.symlink('small', path.join(pkg, 'link'));
  execFileSync('/usr/bin/tar', ['--format=ustar', '-czf', linkTar, '-C', root, 'package/link'], { env: environment });
  await assert.rejects(inspect(linkTar, 'npm'), { code: 'dependency_archive_invalid' });
  const malformed = path.join(root, 'malformed');
  await fs.writeFile(malformed, 'not an archive');
  await assert.rejects(inspect(malformed, 'npm'), { code: 'dependency_archive_invalid' });
  await assert.rejects(inspect(malformed, 'pip'), { code: 'dependency_archive_invalid' });
  const physicalEntry = (type: 'File' | 'ExtendedHeader', name: string, body: Buffer) => {
    const header = Buffer.alloc(512);
    new Header({ type, path: name, size: body.length, mode: 0o644 }).encode(header);
    return Buffer.concat([header, body, Buffer.alloc((512 - body.length % 512) % 512)]);
  };
  const paxRecord = (value: string) => {
    let size = Buffer.byteLength(value) + 3;
    while (size !== Buffer.byteLength(`${size} ${value}\n`)) size = Buffer.byteLength(`${size} ${value}\n`);
    return Buffer.from(`${size} ${value}\n`);
  };
  const dataEntry = physicalEntry('File', 'package/plain', Buffer.from('ok'));
  const paxArchive = async (value: string) => {
    const file = path.join(root, 'pax.tgz');
    await fs.writeFile(file, gzipSync(Buffer.concat([
      physicalEntry('ExtendedHeader', 'PaxHeader', paxRecord(value)), dataEntry, Buffer.alloc(1024),
    ])));
    return file;
  };
  await inspect(await paxArchive('path=package/renamed'), 'npm');
  for (const value of ['size=2', 'GNU.sparse.size=2', 'unknown=value', 'path=../escape', 'path=package/a\0hidden']) {
    await assert.rejects(inspect(await paxArchive(value), 'npm'), { code: 'dependency_archive_invalid' });
  }
  const trailing = path.join(root, 'trailing.tgz');
  await fs.writeFile(trailing, gzipSync(Buffer.concat([dataEntry, Buffer.alloc(512), dataEntry])));
  await assert.rejects(inspect(trailing, 'npm'), { code: 'dependency_archive_invalid' });
  const truncated = path.join(root, 'truncated.tgz');
  await fs.writeFile(truncated, gzipSync(dataEntry.subarray(0, 513)));
  await assert.rejects(inspect(truncated, 'npm'), { code: 'dependency_archive_invalid' });
  // Exercise body and metadata boundaries spanning decompressor chunks.
  const spanning = path.join(root, 'spanning.tgz');
  await fs.writeFile(spanning, gzipSync(Buffer.concat([
    physicalEntry('File', 'package/first', Buffer.alloc(63 * 1024)),
    physicalEntry('ExtendedHeader', 'PaxHeader', paxRecord(`uname=${'a'.repeat(4000)}`)),
    dataEntry, Buffer.alloc(1024),
  ])));
  await inspect(spanning, 'npm');
  console.log('workspace dependency archive smoke: PASS');
} finally { await fs.rm(root, { recursive: true, force: true }); }
