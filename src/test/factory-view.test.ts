import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { branchOf, type Event, initialState, reduce } from '@agent-works/core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readAsset } from '../../server/assets.ts';
import { factoryOfPath, scopeSnapshot } from '../floor/factory.ts';
import type { SnapshotActionLike, SnapshotLike } from '../floor/model.ts';
import { taskOf } from '../screens/merge-brief/model.ts';
import { fetchList } from '../screens/prs/model.ts';

const TASKS = ['alpha/t1', 'alpha/t2', 'beta/t1', 'beta/t2'];

const events = (orders: readonly { task: string; shipment: string | null; pr: boolean }[]): Event[] =>
  orders.flatMap(({ task, shipment, pr }, i): Event[] => [
    { source: 'human', kind: 'order', task, shipment: shipment === null ? null : { id: shipment, size: 9 } },
    ...(pr
      ? [
          {
            source: 'webhook',
            kind: 'change',
            repo: 'acme/app',
            headRepo: 'acme/app',
            number: i + 1,
            branch: branchOf(task),
            author: 'nova',
            state: 'open',
            headSha: `h${i}`,
            at: 1,
          } as const,
        ]
      : []),
  ]);

describe('the address of a factory', () => {
  it('names the factory only under /f/<factory>', () => {
    expect(['/f/alpha', '/f/alpha/', '/f/a-1/'].map(factoryOfPath)).toEqual(['alpha', 'alpha', 'a-1']);
    expect(['/', '/f/', '/f/Alpha/', '/factory/alpha', '/x/f/alpha', '/f/alpha_1'].map(factoryOfPath)).toEqual(
      Array(6).fill(null),
    );
  });

  it('serves the floor page, and no other path under it', () => {
    const root = mkdtempSync(join(tmpdir(), 'aw-factory-'));
    writeFileSync(join(root, 'index.html'), '<p>floor</p>');
    try {
      for (const path of ['/', '/f/alpha', '/f/alpha/'])
        expect(readAsset(root, path)?.body.toString(), path).toBe('<p>floor</p>');
      for (const path of ['/f', '/f/', '/f/Alpha/', '/f/alpha/x', '/g/alpha/'])
        expect(readAsset(root, path), path).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('opens the merge brief of its own factory only', () => {
    expect(taskOf('?task=alpha%2Ft1', 'alpha')).toBe('alpha/t1');
    expect(taskOf('?task=beta%2Ft1', 'alpha')).toBeNull();
    expect(taskOf('?task=beta%2Ft1')).toBe('beta/t1');
  });

  it('lists the PRs of its own factory only', async () => {
    const ask = (async () =>
      new Response(JSON.stringify({ rows: TASKS.map((task) => ({ task })) }))) as unknown as typeof fetch;
    const tasks = async (factory: string | null) => {
      const list = await fetchList(ask, factory);
      return list.phase === 'rows' ? list.rows.map((row) => row.task) : list.phase;
    };
    expect(await tasks('alpha')).toEqual(['alpha/t1', 'alpha/t2']);
    expect(await tasks('beta')).toEqual(['beta/t1', 'beta/t2']);
    expect(await tasks('gamma')).toEqual([]);
    expect(await tasks(null)).toEqual(TASKS);
  });
});

describe('the floor of one factory', () => {
  const order = fc.record({
    task: fc.constantFrom(...TASKS),
    shipment: fc.constantFrom(null, 's1', 's2'),
    pr: fc.boolean(),
  });
  const actions: SnapshotActionLike[] = [
    ...TASKS.map((task) => ({ kind: 'ready_to_merge', task })),
    ...TASKS.map((task) => ({ kind: 'alert', subject: task })),
    ...TASKS.map((task, i) => ({ kind: 'alert', subject: `acme/app#${i}@${branchOf(task)}` })),
    { kind: 'website', site: 'example.com:443' },
    { kind: 'alert', subject: 'not a task' },
  ];
  const MACHINE = actions.slice(-2);

  it('splits boxes, PRs and action items between the factories and hides nothing of the machine', () => {
    fc.assert(
      fc.property(fc.uniqueArray(order, { selector: (o) => o.task }), (orders) => {
        const state = events(orders).reduce((s, e) => reduce(s, e).state, initialState({ budget: 9, approvals: 1 }));
        const all: SnapshotLike = { rev: 1, state, actions, paused: ['nova'] };
        const [alpha, beta] = ['alpha', 'beta'].map((factory) => scopeSnapshot(all, factory));
        for (const key of ['boxes', 'changes'] as const) {
          const a = Object.keys(alpha?.state[key] ?? {});
          const b = Object.keys(beta?.state[key] ?? {});
          expect(a.filter((id) => !id.includes('alpha/'))).toEqual([]);
          expect(b.filter((id) => !id.includes('beta/'))).toEqual([]);
          expect([...a, ...b].sort()).toEqual(Object.keys(state[key]).sort());
        }
        for (const [factory, view] of [
          ['alpha', alpha],
          ['beta', beta],
        ] as const) {
          for (const shipment of Object.values(view?.state.shipments ?? {}))
            expect(shipment.members.some((id) => id.startsWith(`${factory}/`))).toBe(true);
          for (const shipment of Object.values(state.shipments))
            if (shipment.members.some((id) => id.startsWith(`${factory}/`)))
              expect(view?.state.shipments).toHaveProperty(shipment.id);
          expect(view?.paused).toEqual(['nova']);
          const kept = view?.actions ?? [];
          expect(kept.slice(-2)).toEqual(MACHINE);
          for (const action of kept.slice(0, -2)) expect(`${action.task ?? action.subject}`).toContain(`${factory}/`);
          expect(kept.length).toBe(MACHINE.length + 6);
        }
      }),
      { seed: 20261129 },
    );
  });

  it('puts a shipment alert on the floors of its members', () => {
    const state = events([
      { task: 'alpha/t1', shipment: 's1', pr: false },
      { task: 'beta/t1', shipment: 's2', pr: false },
    ]).reduce((s, e) => reduce(s, e).state, initialState({ budget: 9, approvals: 1 }));
    const all: SnapshotLike = { rev: 1, state, actions: [{ kind: 'alert', subject: 's1' }] };
    expect(scopeSnapshot(all, 'alpha').actions).toHaveLength(1);
    expect(scopeSnapshot(all, 'beta').actions).toEqual([]);
  });
});
