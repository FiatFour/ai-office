import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { isLang, langFromLocale, type UserSettings } from '@agent-works/core/lang';

export const pidAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
};

export const DEFAULT_PORT = 7420;
export const VERSION = '0.1.0';
export const DEFAULT_IMAGE = 'aw-cage:dev';

export const resolveHome = (env: NodeJS.ProcessEnv): string => env.AGENT_WORKS_HOME ?? join(homedir(), '.agent-works');

export const imageFor = (env: NodeJS.ProcessEnv): string => env.AGENT_WORKS_CAGE_IMAGE ?? DEFAULT_IMAGE;

/** LC_ALL, LC_MESSAGES and LANG name the locale, in that order. C and POSIX name none, so the runtime's own locale does. */
export const osLocale = (
  env: NodeJS.ProcessEnv,
  runtime: () => string = () => Intl.DateTimeFormat().resolvedOptions().locale,
): string => {
  const posix = [env.LC_ALL, env.LC_MESSAGES, env.LANG].find((value) => value !== undefined && value !== '');
  return posix === undefined || /^(C|POSIX)(\.|$)/.test(posix) ? runtime() : posix;
};

export class InvalidSettings extends Error {}

export const parseSettingsPatch = (body: unknown): Partial<UserSettings> => {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new InvalidSettings('expected an object');
  for (const [key, value] of Object.entries(body)) {
    if (key !== 'lang' && key !== 'agentLang') throw new InvalidSettings(`${key} is not a setting`);
    if (!isLang(value)) throw new InvalidSettings(`${key} must be en or th`);
  }
  return body as Partial<UserSettings>;
};

export interface SettingsStore {
  readonly read: () => UserSettings;
  readonly save: (patch: Partial<UserSettings>) => UserSettings;
}

const readJson = (path: string): Record<string, unknown> => {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch (error) {
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
};

/**
 * `<home>/config.json`, one file for every factory of this HQ home. It is read on every call, so a `--lang` written by
 * a second CLI process reaches the HQ already running. Until the person chooses, the language follows the OS locale.
 */
export const userSettings = (home: string, env: NodeJS.ProcessEnv = process.env): SettingsStore => {
  const path = join(home, 'config.json');
  const read = (): UserSettings => {
    const saved = readJson(path);
    return {
      lang: isLang(saved.lang) ? saved.lang : langFromLocale(osLocale(env)),
      agentLang: isLang(saved.agentLang) ? saved.agentLang : 'en',
    };
  };
  return {
    read,
    save: (patch) => {
      mkdirSync(home, { recursive: true });
      const next = `${path}.${process.pid}.tmp`;
      writeFileSync(next, `${JSON.stringify({ ...readJson(path), ...patch }, null, 2)}\n`);
      renameSync(next, path);
      return read();
    },
  };
};

/** Changes are kept in memory over `base` and never written. The demo uses it: it may show the person's language, not change it. */
export const sessionSettings = (base: SettingsStore, first: Partial<UserSettings> = {}): SettingsStore => {
  let over = first;
  const read = (): UserSettings => ({ ...base.read(), ...over });
  return {
    read,
    save: (patch) => {
      over = { ...over, ...patch };
      return read();
    },
  };
};

export const hqIdFor = (home: string): string => {
  const path = join(home, 'hq-id');
  mkdirSync(home, { recursive: true });
  if (existsSync(path)) return readFileSync(path, 'utf8').trim();
  const id = randomBytes(3).toString('hex');
  writeFileSync(path, id);
  return id;
};

export interface RuntimeFile {
  readonly pid: number;
  readonly port: number;
  readonly startedAt: number;
  readonly url: string;
}

export const runtimePath = (home: string): string => join(home, 'hq.json');

export const readRuntime = (home: string): RuntimeFile | null => {
  try {
    return JSON.parse(readFileSync(runtimePath(home), 'utf8')) as RuntimeFile;
  } catch {
    return null;
  }
};

export const writeRuntime = (home: string, runtime: RuntimeFile): void => {
  writeFileSync(runtimePath(home), JSON.stringify(runtime));
};

export const clearRuntime = (home: string, pid: number): void => {
  if (readRuntime(home)?.pid === pid) rmSync(runtimePath(home), { force: true });
};

const within = (parent: string, path: string): boolean => {
  const rel = relative(parent, path);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

const nativeReal = (path: string): string => realpathSync.native(path);

export const agentWritableRoots = (home: string): string[] =>
  ['cages', 'homes'].map((name) => {
    const dir = join(home, name);
    try {
      return nativeReal(dir);
    } catch {
      return dir;
    }
  });

const identity = (path: string): string | null => {
  try {
    const { dev, ino } = statSync(path, { bigint: true });
    return ino === 0n ? null : `${dev}:${ino}`;
  } catch {
    return null;
  }
};

export const insideCage = (home: string, path: string): boolean => {
  let real: string;
  try {
    real = nativeReal(path);
  } catch {
    return false;
  }
  const roots = agentWritableRoots(home);
  if (roots.some((root) => within(root, real))) return true;
  const rootIds = new Set(roots.map(identity).filter((id): id is string => id !== null));
  if (rootIds.size === 0) return false;
  for (let dir = real; ; dir = dirname(dir)) {
    const id = identity(dir);
    if (id !== null && rootIds.has(id)) return true;
    if (dirname(dir) === dir) return false;
  }
};
