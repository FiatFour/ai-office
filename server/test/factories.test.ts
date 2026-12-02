import { branchOf, factoryOf, taskOfBranch } from '@agent-works/core';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import type { AgentRuntime, Ticket } from '../agents/runtime.ts';
import { type Script, scripted } from '../agents/scripted.ts';
import { GITHUB_WRITES, github, githubScope } from '../githost/github.ts';
import { GITLAB_WRITES, gitlab, gitlabScope } from '../githost/gitlab.ts';
import { type GitHost, guard, WriteRefused } from '../githost/host.ts';
import { factoryLabel, routeChange } from '../githost/watch.ts';
import { type RunningHq, startHq } from '../hq.ts';
import { cagesMode } from '../modes/cages.ts';
import { FakeGithub } from './fakes/github-api.ts';
import { FakeGitlab } from './fakes/gitlab-api.ts';
import { hasSqlite, tempDir } from './helpers.ts';

const SEED = 20261129;
// Two factories on one repository, with the same task names, so only the factory tells the branches apart.
const TASKS = ['alpha/t1', 'alpha/t2', 'beta/t1', 'beta/t2'] as const;
const other = (task: string) => (factoryOf(task) === 'alpha' ? 'beta' : 'alpha');

const segment = fc.stringMatching(/^[a-z0-9][a-z0-9-]{0,8}$/);
const task = fc.tuple(segment, segment).map(([factory, name]) => `${factory}/${name}`);

describe('routing a PR to its factory', () => {
  it('names the factory and the task in the branch, so no two tasks share one', () => {
    fc.assert(
      fc.property(task, task, (a, b) => {
        expect(branchOf(a)).toBe(`aw/${factoryOf(a)}/${a.split('/')[1]}`);
        expect(taskOfBranch(branchOf(a))).toBe(a);
        expect(branchOf(a) === branchOf(b)).toBe(a === b);
      }),
      { seed: SEED },
    );
  });

  it('routes by the branch, and refuses only a PR whose factory labels all name other factories', () => {
    const label = fc.oneof(segment.map(factoryLabel), fc.constantFrom('bug', 'aw-bench', 'agent-works'));
    fc.assert(
      fc.property(task, fc.array(label, { maxLength: 4 }), fc.boolean(), (id, extra, withOwn) => {
        const own = factoryLabel(factoryOf(id));
        const labels = withOwn ? [...extra, own.toUpperCase()] : extra.filter((l) => l !== own);
        const claimsAnother = labels.some((l) => l.toLowerCase().startsWith('agent-works:'));
        expect(routeChange({ branch: branchOf(id), labels })).toBe(withOwn || !claimsAnother ? id : null);
      }),
      { seed: SEED },
    );
  });

  it('routes an unlabelled PR from before labels, and no branch that is not aw/<factory>/<task>', () => {
    expect(routeChange({ branch: 'aw/alpha/t1' })).toBe('alpha/t1');
    for (const branch of ['aw/t1', 'aw/p3-9', 'alpha/t1', 'aw/alpha/t1/x', 'feature/aw/alpha/t1'])
      expect(routeChange({ branch, labels: ['agent-works:alpha'] }), branch).toBeNull();
  });
});

describe('the factory label on the host', () => {
  it('is written to the new PR, and comes back when the PR is read again', async () => {
    const fake = new FakeGithub();
    const host = github({ repo: 'acme/app', base: 'main', send: fake.transport('aw-nova'), log: () => {} });
    fake.commitOn('aw/alpha/t1', { 'a.txt': 'a\n' });
    const spec = { branch: 'aw/alpha/t1', base: 'main', title: 't', body: 'b', label: 'agent-works:alpha' };
    expect(await host.openChange('acme/app', spec)).toMatchObject({ labels: ['agent-works:alpha'] });
    expect(await host.findChange('acme/app', 'aw/alpha/t1')).toMatchObject({ labels: ['agent-works:alpha'] });
    expect((await host.snapshot('acme/app', 1)).change.labels).toEqual(['agent-works:alpha']);
    expect(fake.prs[0]?.labels).toEqual(['agent-works:alpha']);
    fake.commitOn('aw/alpha/t2', { 'b.txt': 'b\n' });
    const bare = await host.openChange('acme/app', { branch: 'aw/alpha/t2', base: 'main', title: 't', body: 'b' });
    expect(bare).not.toHaveProperty('labels');
    expect(fake.calls.filter((c) => c.path.endsWith('/labels'))).toHaveLength(1);
  });

  it('is written with a GitLab MR', async () => {
    const fake = new FakeGitlab();
    const host = gitlab({ repo: 'acme/app', base: 'main', send: fake.transport('aw-nova'), log: () => {} });
    const spec = { branch: 'aw/beta/t1', base: 'main', title: 't', body: 'b', label: 'agent-works:beta' };
    expect(await host.openChange('acme/app', spec)).toMatchObject({ labels: ['agent-works:beta'] });
    expect(await host.findChange('acme/app', 'aw/beta/t1')).toMatchObject({ labels: ['agent-works:beta'] });
  });

  it('leaves the PR open and unlabelled when the host refuses the label', async () => {
    const fake = new FakeGithub();
    const send = fake.transport('aw-nova');
    const host = github({
      repo: 'acme/app',
      base: 'main',
      send: (request) =>
        request.path.endsWith('/labels') ? Promise.resolve({ status: 403, body: {} }) : send(request),
      log: () => {},
    });
    fake.commitOn('aw/alpha/t1', { 'a.txt': 'a\n' });
    const spec = { branch: 'aw/alpha/t1', base: 'main', title: 't', body: 'b', label: 'agent-works:alpha' };
    const opened = await host.openChange('acme/app', spec);
    expect(opened).toMatchObject({ number: 1, branch: 'aw/alpha/t1' });
    expect(opened).not.toHaveProperty('labels');
  });

  it('is the only label a write may carry', async () => {
    const send = async () => ({ status: 200, body: {} });
    const writes = (rules: typeof GITHUB_WRITES, scope: ReturnType<typeof githubScope>, path: string) => {
      const api = guard('github', rules, scope, send, () => {});
      return (body: unknown) => api({ method: 'POST', path, body });
    };
    const github = writes(GITHUB_WRITES, githubScope('a/b', 'main'), '/repos/a/b/issues/1/labels');
    const two = ['agent-works:alpha', 'agent-works:beta'];
    for (const body of [{ labels: ['bug'] }, { labels: two }, { labels: [] }, { labels: 'agent-works:alpha' }, {}])
      await expect(github(body), JSON.stringify(body)).rejects.toThrow(WriteRefused);
    await expect(github({ labels: ['agent-works:alpha'] })).resolves.toEqual({});

    const gitlab = writes(GITLAB_WRITES, gitlabScope('a/b', 'main'), '/projects/a%2Fb/merge_requests');
    const mr = { source_branch: 'aw/alpha/t1', target_branch: 'main', title: 't', description: 'd' };
    for (const labels of ['bug', 'agent-works:', 'agent-works:a b', two.join(','), ['agent-works:alpha']])
      await expect(gitlab({ ...mr, labels }), String(labels)).rejects.toThrow(WriteRefused);
    await expect(gitlab({ ...mr, labels: 'agent-works:alpha' })).resolves.toEqual({});
  });
});

const ticket = (id: string): Ticket => ({ id, kind: 'feature', title: id, body: id, url: null, risk: null });
const script = (id: string): Script => ({
  author: [{ files: [{ path: `src/${id.replace('/', '-')}.txt`, content: `${id}\n` }] }],
  reviews: [{ verdict: 'approve', body: 'fine', comments: [] }],
});
const byTask = <T>(make: (id: string) => T): Record<string, T> => Object.fromEntries(TASKS.map((id) => [id, make(id)]));

/** What is already on the host for a task before HQ takes its ticket. */
type Before = 'nothing' | 'unlabelled' | 'own' | 'foreign';

const running: RunningHq[] = [];
afterEach(async () => {
  await Promise.all(running.splice(0).map((hq) => hq.close()));
});

const hostOf = (fake: FakeGithub, login: string) =>
  github({ repo: 'acme/app', base: 'main', send: fake.transport(login), log: () => {} });

const seed = async (fake: FakeGithub, host: GitHost, id: string, state: Exclude<Before, 'nothing'>) => {
  fake.commitOn(branchOf(id), { [`src/${id.replace('/', '-')}.txt`]: 'by hand\n' });
  const opened = await host.openChange('acme/app', { branch: branchOf(id), base: 'main', title: id, body: id });
  const pr = fake.prs.find((p) => p.number === opened.number);
  if (pr === undefined) throw new Error('the fake lost the PR');
  if (state === 'own') pr.labels = [factoryLabel(factoryOf(id))];
  if (state === 'foreign') pr.labels = [factoryLabel(other(id))];
  return opened.number;
};

const boot = async (runtime?: (fake: FakeGithub, host: GitHost) => AgentRuntime) => {
  const fake = new FakeGithub();
  const host = hostOf(fake, 'aw-nova');
  const agent = runtime?.(fake, host) ?? scripted({ scripts: byTask(script) });
  const hq = await startHq({
    home: tempDir('factories'),
    port: 0,
    mode: cagesMode({
      host,
      reviewHost: hostOf(fake, 'vega'),
      repo: 'acme/app',
      base: 'main',
      tickets: byTask(ticket),
      author: 'nova',
      reviewer: 'vega',
      workers: { nova: agent, vega: agent },
      pollMs: 20,
      settleMs: 5,
      reviewRetryMs: 5,
    }),
  });
  running.push(hq);
  return { fake, hq };
};

const take = async (hq: RunningHq, id: string) => {
  const res = await fetch(`${hq.url}/api/tickets`, { method: 'POST', body: JSON.stringify({ id }) });
  expect(res.status).toBe(200);
};

const until = async (hq: RunningHq, done: () => boolean) => {
  const deadline = Date.now() + 10_000;
  while (!done()) {
    if (Date.now() > deadline) throw new Error(`stuck: ${JSON.stringify(hq.snapshot().state.boxes)}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

describe.skipIf(!hasSqlite)('two factories on one repository', () => {
  const run = async (orders: readonly (typeof TASKS)[number][], before: Readonly<Record<string, Before>>) => {
    const ordered = [...new Set(orders)];
    const seeded = new Map<string, number>();
    const { fake, hq } = await boot();
    for (const id of ordered) {
      const state = before[id] ?? 'nothing';
      if (state !== 'nothing') seeded.set(id, await seed(fake, hostOf(fake, 'aw-nova'), id, state));
    }
    const heads = new Map(ordered.map((id) => [id, fake.refs.get(branchOf(id))]));
    // A foreign PR fails its job for good, so a second order of that ticket would only wait on the failure.
    for (const id of orders.filter((id, i) => before[id] !== 'foreign' || orders.indexOf(id) === i)) await take(hq, id);
    const done = (id: string) => {
      const box = hq.snapshot().state.boxes[id];
      return before[id] === 'foreign' ? box?.state === 'belt' && box.worker === null : box?.state === 'merge';
    };
    await until(hq, () => ordered.every(done) && hq.snapshot().mode?.jobs.length === 0);

    const { state } = hq.snapshot();
    expect(fake.prs.map((pr) => pr.head).sort()).toEqual(ordered.map(branchOf).sort());
    for (const id of ordered) {
      const box = state.boxes[id];
      const [pr] = fake.prs.filter((p) => p.head === branchOf(id));
      const had = before[id] ?? 'nothing';
      if (had === 'foreign') {
        expect(box).not.toHaveProperty('pr');
        expect(fake.refs.get(branchOf(id))).toBe(heads.get(id));
        expect(pr?.labels).toEqual([factoryLabel(other(id))]);
        continue;
      }
      expect(box).toHaveProperty('pr', `acme/app#${pr?.number}@${branchOf(id)}`);
      if (had !== 'nothing') {
        expect(pr?.number).toBe(seeded.get(id));
        expect(fake.refs.get(branchOf(id))).toBe(heads.get(id));
      }
      expect(pr?.labels).toEqual(had === 'unlabelled' ? [] : [factoryLabel(factoryOf(id))]);
    }
    await running.pop()?.close();
  };

  it('does not adopt a PR of another factory that appears while the worker is writing', async () => {
    const { fake, hq } = await boot((fake, host) => {
      const agent = scripted({ scripts: byTask(script) });
      return {
        id: agent.id,
        run: async (job) => {
          if (job.role === 'author' && fake.prs.length === 0) await seed(fake, host, job.task, 'foreign');
          return agent.run(job);
        },
      };
    });
    await take(hq, 'alpha/t1');
    await until(hq, () => hq.snapshot().state.boxes['alpha/t1']?.worker === null);
    expect(fake.prs.map((pr) => pr.labels)).toEqual([['agent-works:beta']]);
    expect(hq.snapshot().state.boxes['alpha/t1']).toMatchObject({ state: 'belt' });
    expect(hq.snapshot().state.changes).toEqual({});
  });

  it('keeps 1 task to 1 branch and 1 PR for any orders and any PR already on the host', async () => {
    const orders = fc.array(fc.constantFrom(...TASKS), { minLength: 2, maxLength: 7 });
    const before = fc.record(
      Object.fromEntries(
        TASKS.map((id) => [id, fc.constantFrom<Before>('nothing', 'nothing', 'unlabelled', 'own', 'foreign')]),
      ),
    );
    await fc.assert(fc.asyncProperty(orders, before, run), {
      seed: SEED,
      numRuns: 12,
      examples: [[['alpha/t1', 'beta/t1', 'alpha/t1'], { 'beta/t1': 'foreign' }]],
    });
  }, 120_000);
});
