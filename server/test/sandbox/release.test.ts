import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SandboxDriver } from '../../sandbox/container.ts';
import type { Engine, RunResult } from '../../sandbox/engine.ts';
import { folder, tempDir } from '../helpers.ts';

const OK: RunResult = { code: 0, out: '', err: '', timedOut: false };

/** Like docker's address pool: `rm -f` frees an address and the next container gets the lowest free one. */
const pooledEngine = () => {
  const held = new Map<string, number>();
  const hooks: { removed: () => Promise<void> } = { removed: async () => {} };
  const take = (container: string) => {
    let host = 2;
    while ([...held.values()].includes(host)) host++;
    held.set(container, host);
  };
  const run = async (args: readonly string[]): Promise<RunResult> => {
    if (args[0] === 'rm') {
      held.delete(args.at(-1) ?? '');
      await hooks.removed();
    }
    if (args.includes('/scan/git-scan.mjs')) return { ...OK, out: '{"clean":true,"issues":[]}' };
    return OK;
  };
  const ok = async (args: readonly string[]): Promise<string> => {
    const name = args[args.indexOf('--name') + 1] ?? '';
    if (args[0] === 'run') take(name);
    if (args[0] === 'network' && args[1] === 'connect') take(args[3] ?? '');
    if (args[0] !== 'inspect') return '';
    const container = args[1] ?? '';
    const network = container.replace(/-(proxy|cage-.*)$/, '-internal');
    const IPAddress = `10.0.0.${held.get(container)}`;
    return JSON.stringify([{ NetworkSettings: { Networks: { [network]: { IPAddress } } } }]);
  };
  const engine = {
    name: 'docker',
    run,
    ok,
    info: async () => ({ ok: true, version: '0', rootless: false, error: null }),
    follow: () => ({ stop: () => {} }),
  } as unknown as Engine;
  return { engine, hooks };
};

const drivers: SandboxDriver[] = [];
afterEach(async () => {
  await Promise.all(drivers.splice(0).map((driver) => driver.removeAll()));
});

const setup = () => {
  const home = tempDir('release');
  const source = folder(tempDir('release-src'), 'source');
  const { engine, hooks } = pooledEngine();
  const driver = new SandboxDriver({
    engine,
    home,
    hq: 'abc123',
    image: 'img',
    workerAllow: { nova: ['own.invalid'] },
  });
  drivers.push(driver);
  return {
    engine,
    hooks,
    driver,
    start: (worker: string) => driver.startCage({ task: `acme/${worker}`, worker, source }),
    registry: () =>
      Object.values(JSON.parse(readFileSync(join(home, 'sandbox', 'abc123', 'cages.json'), 'utf8'))) as unknown[],
  };
};

describe('releasing a cage whose address another cage now holds', () => {
  const nova = { agent: 'nova', allow: ['own.invalid'] };

  it('keeps the newer cage registered when the older one was removed outside HQ', async () => {
    const { engine, driver, start, registry } = setup();
    const vega = await start('vega');
    await engine.run(['rm', '-f', vega.container]);
    const next = await start('nova');
    expect(registry()).toEqual([nova]);
    expect(await driver.releaseCage(vega.id)).toBe(true);
    expect(registry()).toEqual([nova]);
    await driver.releaseCage(next.id);
    expect(registry()).toEqual([]);
  });

  it('keeps a cage that took the address while the older one was still being released', async () => {
    const { hooks, driver, start, registry } = setup();
    const vega = await start('vega');
    hooks.removed = async () => {
      hooks.removed = async () => {};
      await start('nova');
    };
    await driver.releaseCage(vega.id);
    expect(registry()).toEqual([nova]);
  });
});
