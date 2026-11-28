import { afterEach, describe, expect, it } from 'vitest';
import { scripted } from '../agents/scripted.ts';
import { github } from '../githost/github.ts';
import { type RunningHq, startHq } from '../hq.ts';
import { cagesMode } from '../modes/cages.ts';
import type { Denial } from '../sandbox/firewall.ts';
import type { Snapshot } from '../snapshot.ts';
import { FakeGithub } from './fakes/github-api.ts';
import { SCRIPTS, TICKETS } from './fixtures/factory.ts';
import { hasSqlite, tempDir } from './helpers.ts';

const running: RunningHq[] = [];
afterEach(async () => {
  await Promise.all(running.splice(0).map((hq) => hq.close()));
});

const boot = async () => {
  let deny: (denial: Denial) => void = () => {};
  const allowed: string[] = [];
  const send = new FakeGithub().transport('aw-nova');
  const host = github({ repo: 'acme/app', base: 'main', send, log: () => {} });
  const agent = scripted({ scripts: SCRIPTS });
  const hq = await startHq({
    home: tempDir('action-items'),
    port: 0,
    makeDriver: async (_hq, onDenial) => {
      deny = onDenial;
      return null;
    },
    mode: cagesMode({
      host,
      repo: 'acme/app',
      base: 'main',
      tickets: TICKETS,
      author: 'nova',
      reviewer: 'vega',
      workers: { nova: agent, vega: agent },
      egress: {
        allow: async (site) => {
          allowed.push(site);
        },
      },
    }),
  });
  running.push(hq);
  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${hq.url}${path}`, { method: 'POST', body: JSON.stringify(body) });
    return { status: res.status, json: (await res.json()) as Record<string, unknown> };
  };
  const snapshot = async () => (await (await fetch(`${hq.url}/api/snapshot`)).json()) as Snapshot;
  const websites = async () =>
    (await snapshot()).actions.flatMap((item) => (item.kind === 'website' ? [[item.site, item.allow]] : []));
  const denied = (host: string, reason = 'not-allowlisted') =>
    deny({ host, port: 443, agent: 'nova', reason, at: new Date().toISOString() });
  return { post, snapshot, websites, denied, allowed };
};

describe.skipIf(!hasSqlite)('the requests of the Action items screen', () => {
  it('Allow opens the website and leaves the paused worker paused; only resume lifts it', async () => {
    const { post, snapshot, websites, denied, allowed } = await boot();
    for (let n = 0; n < 3; n += 1) denied('api.stripe.com');
    expect((await snapshot()).paused).toEqual(['nova']);

    expect((await post('/api/actions/allow', { host: 'api.stripe.com', port: 443 })).status).toBe(200);
    expect(allowed).toEqual(['api.stripe.com:443']);
    expect(await websites()).toEqual([]);
    expect((await snapshot()).paused).toEqual(['nova']);

    expect((await post('/api/workers/resume', { worker: 'nova' })).json).toEqual({ resumed: true });
    expect((await snapshot()).paused).toEqual([]);
  });

  it('Dismiss hides a website until it is denied again, and resumes nothing', async () => {
    const { post, snapshot, websites, denied, allowed } = await boot();
    for (let n = 0; n < 3; n += 1) denied('a.example');
    denied('b.example');
    expect((await post('/api/actions/dismiss', { site: 'a.example:443' })).json).toEqual({
      dismissed: 'a.example:443',
    });
    expect(await websites()).toEqual([['b.example:443', true]]);
    expect((await snapshot()).paused).toEqual(['nova']);
    expect(allowed).toEqual([]);

    denied('a.example');
    expect(await websites()).toEqual([
      ['b.example:443', true],
      ['a.example:443', true],
    ]);
    expect((await post('/api/actions/dismiss', { site: 'never.example:443' })).status).toBe(400);
    expect((await post('/api/actions/dismiss', {})).status).toBe(400);
  });

  it('a fronting host gets no Allow, and Dismiss does not make HQ forget that', async () => {
    const { post, websites, denied, allowed } = await boot();
    denied('fronted.example', 'sni-mismatch');
    expect(await websites()).toEqual([['fronted.example:443', false]]);
    expect((await post('/api/actions/allow', { host: 'fronted.example' })).status).toBe(400);

    expect((await post('/api/actions/dismiss', { site: 'fronted.example:443' })).status).toBe(200);
    expect(await websites()).toEqual([]);
    denied('fronted.example');
    expect(await websites()).toEqual([['fronted.example:443', false]]);
    expect((await post('/api/actions/allow', { host: 'fronted.example' })).status).toBe(400);
    expect(allowed).toEqual([]);
  });

  it('a name Allow cannot take can still be dismissed', async () => {
    const { post, websites, denied } = await boot();
    denied('*.com');
    const [[site, allow] = []] = await websites();
    expect(allow).toBe(false);
    expect((await post('/api/actions/dismiss', { site })).status).toBe(200);
    expect(await websites()).toEqual([]);
  });
});
