import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SandboxDriver } from '../../sandbox/container.ts';
import { folder, tempDir } from '../helpers.ts';
import { pooledEngine } from './pooled-engine.ts';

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
