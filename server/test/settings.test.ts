import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { InvalidSettings, osLocale, parseSettingsPatch, sessionSettings, userSettings } from '../config.ts';
import { startHq } from '../hq.ts';
import { canSpawnTs, exited, folder, hasSqlite, tempDir } from './helpers.ts';

const BIN = fileURLToPath(new URL('../../bin/agent-works.ts', import.meta.url));

const saved = (home: string): unknown => JSON.parse(readFileSync(join(home, 'config.json'), 'utf8'));

describe('the first run language', () => {
  const runtime = () => 'th-TH';

  it('takes LC_ALL, then LC_MESSAGES, then LANG', () => {
    expect(osLocale({ LC_ALL: 'th_TH.UTF-8', LANG: 'en_US.UTF-8' }, runtime)).toBe('th_TH.UTF-8');
    expect(osLocale({ LC_ALL: '', LC_MESSAGES: 'en_GB', LANG: 'th_TH' }, runtime)).toBe('en_GB');
    expect(osLocale({ LANG: 'en_US.UTF-8' }, runtime)).toBe('en_US.UTF-8');
  });

  it('asks the runtime when the variables are unset or name no locale', () => {
    for (const env of [{}, { LANG: 'C' }, { LANG: 'C.UTF-8' }, { LC_ALL: 'POSIX' }])
      expect(osLocale(env, runtime)).toBe('th-TH');
  });

  it('picks Thai for a th locale and English for any other, writing nothing', () => {
    const home = tempDir('settings');
    expect(userSettings(home, { LANG: 'th_TH.UTF-8' }).read()).toEqual({ lang: 'th', agentLang: 'en' });
    expect(userSettings(home, { LANG: 'ja_JP.UTF-8' }).read()).toEqual({ lang: 'en', agentLang: 'en' });
    expect(readdirSync(home)).toEqual([]);
  });
});

describe('config.json', () => {
  const env = { LANG: 'th_TH.UTF-8' };

  it('keeps the choice over the OS locale, one key at a time, and keeps keys it does not know', () => {
    const home = tempDir('settings');
    writeFileSync(join(home, 'config.json'), JSON.stringify({ other: 1 }));
    const store = userSettings(home, env);
    expect(store.save({ lang: 'en' })).toEqual({ lang: 'en', agentLang: 'en' });
    expect(store.save({ agentLang: 'th' })).toEqual({ lang: 'en', agentLang: 'th' });
    expect(saved(home)).toEqual({ other: 1, lang: 'en', agentLang: 'th' });
    expect(userSettings(home, env).read()).toEqual({ lang: 'en', agentLang: 'th' });
    expect(readdirSync(home)).toEqual(['config.json']);
  });

  it('makes the home it saves into', () => {
    const home = join(tempDir('settings'), 'not-yet');
    userSettings(home, env).save({ lang: 'en' });
    expect(saved(home)).toEqual({ lang: 'en' });
  });

  it('reads a broken or foreign file as nothing chosen', () => {
    const home = tempDir('settings');
    for (const text of ['{', '[]', 'null', '{"lang":"fr","agentLang":7}']) {
      writeFileSync(join(home, 'config.json'), text);
      expect(userSettings(home, env).read()).toEqual({ lang: 'th', agentLang: 'en' });
    }
  });

  it('accepts only known keys with a known language', () => {
    expect(parseSettingsPatch({ lang: 'th', agentLang: 'en' })).toEqual({ lang: 'th', agentLang: 'en' });
    for (const bad of [null, [], 'th', { lang: 'fr' }, { agentLang: 1 }, { theme: 'th' }])
      expect(() => parseSettingsPatch(bad)).toThrow(InvalidSettings);
  });

  it('keeps a session change in memory and leaves the file of the person alone', () => {
    const home = tempDir('settings');
    userSettings(home, env).save({ lang: 'th' });
    const session = sessionSettings(userSettings(home, env));
    expect(session.read().lang).toBe('th');
    expect(session.save({ lang: 'en' }).lang).toBe('en');
    expect(session.read().lang).toBe('en');
    expect(saved(home)).toEqual({ lang: 'th' });
    expect(sessionSettings(userSettings(home, env), { lang: 'en' }).read().lang).toBe('en');
  });
});

describe.skipIf(!hasSqlite)('/api/settings', () => {
  const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${url}/api/settings`, { method: 'POST', headers, body: JSON.stringify(body) });

  it('serves and saves the settings, and refuses a bad body and a foreign page', async () => {
    const home = tempDir('settings-hq');
    const hq = await startHq({ home, port: 0 });
    try {
      userSettings(home).save({ lang: 'en' });
      expect(await (await fetch(`${hq.url}/api/settings`)).json()).toEqual({ lang: 'en', agentLang: 'en' });
      expect(await (await post(hq.url, { lang: 'th' })).json()).toEqual({ lang: 'th', agentLang: 'en' });
      expect(saved(home)).toEqual({ lang: 'th' });
      expect((await post(hq.url, { lang: 'fr' })).status).toBe(400);
      expect((await post(hq.url, { lang: 'en' }, { origin: 'http://evil.example' })).status).toBe(403);
      expect(saved(home)).toEqual({ lang: 'th' });
    } finally {
      await hq.close();
    }
  });

  it('lets a read-only HQ change a session language and still refuses its other writes', async () => {
    const person = tempDir('settings-person');
    userSettings(person).save({ lang: 'th' });
    const hq = await startHq({
      home: tempDir('settings-hq'),
      port: 0,
      readOnly: 'read-only',
      settings: sessionSettings(userSettings(person)),
    });
    try {
      expect(await (await post(hq.url, { lang: 'en' })).json()).toMatchObject({ lang: 'en' });
      expect((await fetch(`${hq.url}/api/stop`, { method: 'POST' })).status).toBe(403);
      expect(saved(person)).toEqual({ lang: 'th' });
    } finally {
      await hq.close();
    }
  });
});

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 20_000,
  });

const repoAt = (root: string, name: string): string => {
  const dir = folder(root, name);
  git(dir, 'init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'a.txt'), 'a');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'init');
  return dir;
};

/** A person with their own HOME, so the default `~/.agent-works` is under a temp folder and never the real one. */
const person = () => {
  const root = tempDir('settings-cli');
  const home = folder(root, 'user');
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    LANG: 'en_US.UTF-8',
    LC_ALL: '',
    LC_MESSAGES: '',
    AGENT_WORKS_PORT: '0',
  };
  delete env.AGENT_WORKS_HOME;
  const cli = (cwd: string, ...args: string[]) => {
    const res = spawnSync(process.execPath, [BIN, ...args], { cwd, env, encoding: 'utf8', timeout: 60_000 });
    return { code: res.status, out: res.stdout, err: res.stderr };
  };
  return { root, home, state: join(home, '.agent-works'), env, cli };
};

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

describe.skipIf(!canSpawnTs)('the language is per user, not per factory', () => {
  const cleanups: (() => unknown)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  }, 60_000);

  const settingsAt = async (out: string) => {
    const url = /http:\/\/127\.0\.0\.1:\d+/.exec(out)?.[0];
    return (await fetch(`${url}/api/settings`)).json();
  };

  it('is one choice in ~/.agent-works/config.json whichever factory the command came from', async () => {
    const { root, state, env, cli } = person();
    env.AGENT_WORKS_PORT = String(await freePort());
    const [one, two] = [repoAt(root, 'one'), repoAt(root, 'two')];
    cleanups.push(() => cli(one, 'stop'));

    const first = cli(one, 'open', '--no-open', '--lang', 'th');
    expect(first.err).toBe('');
    expect(await settingsAt(first.out)).toEqual({ lang: 'th', agentLang: 'en' });
    const second = cli(two, 'open', '--no-open');
    expect(second.out).toContain('reused');
    expect(await settingsAt(second.out)).toEqual({ lang: 'th', agentLang: 'en' });
    expect(cli(one, 'ls').out.match(/^factory /gm)).toHaveLength(2);

    const third = cli(two, 'open', '--no-open', '--lang', 'en');
    expect(await settingsAt(third.out)).toMatchObject({ lang: 'en' });
    expect(saved(state)).toEqual({ lang: 'en' });

    cli(one, 'stop');
    // A new port for each restart, so no pooled connection to the stopped HQ is reused.
    env.AGENT_WORKS_PORT = String(await freePort());
    cli(two, 'open', '--no-open', '--lang', 'th');
    cli(two, 'stop');
    env.AGENT_WORKS_PORT = String(await freePort());
    const again = cli(one, 'open', '--no-open');
    expect(await settingsAt(again.out)).toMatchObject({ lang: 'th' });

    for (const factory of [one, two]) {
      expect(readdirSync(factory).sort()).toEqual(['.git', 'a.txt']);
      expect(git(factory, 'status', '--porcelain')).toBe('');
    }
    for (const file of ['factories.json', 'repos.json'])
      expect(readFileSync(join(state, file), 'utf8')).not.toMatch(/lang/i);
  }, 120_000);

  it('refuses a language it does not have and a command that does not open HQ', () => {
    const { root, state, cli } = person();
    const repo = repoAt(root, 'one');
    // A refusal that stops working would leave an HQ running.
    cleanups.push(() => cli(repo, 'stop'));
    expect(cli(repo, 'open', '--no-open', '--lang', 'fr')).toMatchObject({ code: 2 });
    expect(cli(repo, 'open', '--no-open', '--lang')).toMatchObject({ code: 2 });
    expect(cli(repo, 'ls', '--lang', 'th')).toMatchObject({ code: 2 });
    expect(existsSync(join(state, 'config.json'))).toBe(false);
  }, 60_000);

  const demo = async (env: NodeJS.ProcessEnv, args: string[]) => {
    const child = spawn(process.execPath, [BIN, '--demo', '--no-open', '--port', '0', ...args], { env });
    cleanups.push(async () => {
      child.kill('SIGKILL');
      await exited(child);
    });
    return new Promise<string>((resolve, reject) => {
      let out = '';
      child.stdout.on('data', (chunk: Buffer) => {
        out += chunk;
        const url = /http:\/\/127\.0\.0\.1:\d+/.exec(out)?.[0];
        if (url !== undefined) resolve(url);
      });
      child.once('exit', (code) => reject(new Error(`demo exited ${code}`)));
    });
  };

  it('shows the person their language in the demo, takes --lang for the run, and writes no file', async () => {
    const { state, env } = person();
    userSettings(state, env).save({ lang: 'th' });
    const plain = await demo(env, []);
    expect(await (await fetch(`${plain}/api/settings`)).json()).toMatchObject({ lang: 'th' });
    const asked = await demo(env, ['--lang', 'en']);
    expect(await (await fetch(`${asked}/api/settings`)).json()).toMatchObject({ lang: 'en' });
    await fetch(`${plain}/api/settings`, { method: 'POST', body: JSON.stringify({ lang: 'en', agentLang: 'th' }) });
    expect(saved(state)).toEqual({ lang: 'th' });
    expect(readdirSync(state)).toEqual(['config.json']);
  }, 60_000);
});
