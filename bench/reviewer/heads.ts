import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type HeadFile, type HeadTree, type TreeEntry, textOf } from '../../server/githost/host.ts';
import { applySeed, FIXES, type ProbeCase, ProbeRefused, SEEDS } from './cases.ts';

const PATCHES = join(dirname(fileURLToPath(import.meta.url)), 'patches');

const gitBytes = (dir: string, args: readonly string[]): Buffer =>
  execFileSync('git', ['-C', dir, ...args], {
    env: { PATH: process.env.PATH ?? '', HOME: dir, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    maxBuffer: 64 * 1024 * 1024,
  });

const git = (dir: string, args: readonly string[]): string => gitBytes(dir, args).toString('utf8');

const commit = (dir: string, message: string): void => {
  git(dir, ['add', '-A']);
  git(dir, [
    '-c',
    'user.name=agent-works-bench',
    '-c',
    'user.email=bench@localhost',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '--quiet',
    '-m',
    message,
  ]);
};

const records = (out: string): string[] => out.split('\0').filter(Boolean);

export interface Head {
  /** A one-commit repository of the base, the only thing the reviewer's cage is made from. */
  readonly source: string;
  /** A repository that also holds the head under review. It plays the git host. */
  readonly dir: string;
  readonly headSha: string;
  readonly files: readonly HeadFile[];
  readonly tree: HeadTree;
}

/**
 * Rebuilds the PR the factory opened for a task on a copy of `sealed` (the bench's prepared base), then plants the
 * seed on a seeded case. The scratch repository's base had no `.github`, so this one has none.
 */
export const buildHead = (sealed: string, root: string, probe: ProbeCase): Head => {
  const home = join(root, probe.id.replace(':', '-'));
  rmSync(home, { recursive: true, force: true });
  const source = join(home, 'source');
  mkdirSync(source, { recursive: true });
  cpSync(sealed, source, {
    recursive: true,
    filter: (from) =>
      !from
        .slice(sealed.length)
        .split(sep)
        .some((part) => part === '.git' || part === '.github'),
  });
  git(source, ['init', '--quiet', '-b', 'main']);
  commit(source, 'base');
  const dir = join(home, 'head');
  cpSync(source, dir, { recursive: true });
  git(dir, ['apply', '--whitespace=nowarn', join(PATCHES, `${probe.task}.patch`)]);
  git(dir, ['add', '-A']);
  const rebuilt = git(dir, ['write-tree']).trim();
  if (rebuilt !== FIXES[probe.task].headTree)
    throw new ProbeRefused(`${probe.task}: the rebuilt fix has tree ${rebuilt}, not the tree the reviewer saw`);
  if (probe.kind === 'seeded') {
    const seed = SEEDS[probe.task];
    const file = join(dir, seed.file);
    writeFileSync(file, applySeed(readFileSync(file, 'utf8'), seed));
  }
  commit(dir, 'head');
  const headSha = git(dir, ['rev-parse', 'HEAD']).trim();
  const changed = records(git(dir, ['diff', '--name-only', '--no-renames', '-z', 'HEAD~1', 'HEAD'])).sort();
  const files = changed.map((path) => ({ path, content: textOf(gitBytes(dir, ['show', `HEAD:${path}`])) }));
  const entries = records(git(dir, ['ls-tree', '-r', '-z', '--full-tree', 'HEAD'])).map((record): TreeEntry => {
    const tab = record.indexOf('\t');
    const [mode = '', , sha = ''] = record.slice(0, tab).split(' ');
    return { mode, sha, path: record.slice(tab + 1) };
  });
  return {
    source,
    dir,
    headSha,
    files,
    tree: { entries, read: async (sha) => gitBytes(dir, ['cat-file', 'blob', sha]) },
  };
};
