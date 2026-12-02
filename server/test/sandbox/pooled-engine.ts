import type { Engine, RunResult } from '../../sandbox/engine.ts';

const OK: RunResult = { code: 0, out: '', err: '', timedOut: false };

/** Like docker's address pool: `rm -f` frees an address and the next container gets the lowest free one. */
export const pooledEngine = () => {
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
    bin: 'docker',
    env: { DOCKER_HOST: 'unix:///fake.sock' },
    run,
    ok,
    info: async () => ({ ok: true, version: '0', rootless: false, error: null }),
    follow: () => ({ stop: () => {} }),
  } as unknown as Engine;
  return { engine, hooks };
};
