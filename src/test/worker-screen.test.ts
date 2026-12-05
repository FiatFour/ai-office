import { type Event, initialState, reduce, type State } from '@agent-works/core';
import fc from 'fast-check';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { i18n, initI18n } from '../floor/i18n.ts';
import { floorView, type SnapshotLike } from '../floor/model.ts';
import {
  fileOf,
  floorHref,
  TABS,
  tabOf,
  type WorkerFile,
  workerForKey,
  workerHref,
  workerOf,
} from '../screens/worker/model.ts';
import { MessagesTab, OrderTab, SandboxTab, Stats, TabBar, TerminalTab } from '../screens/worker/view.tsx';

beforeAll(async () => {
  await initI18n('en');
});

const TASK = 'alpha/box-one';
const REPO = 'acme/app';
const HEAD = 'a'.repeat(40);

const run = (events: readonly Event[]): State =>
  events.reduce((state, event) => reduce(state, event).state, initialState({ budget: 3, approvals: 1 }));

const staff: Event[] = [
  { source: 'human', kind: 'add_worker', worker: 'nova' },
  { source: 'human', kind: 'add_worker', worker: 'vega' },
];
const order: Event = { source: 'human', kind: 'order', task: TASK, shipment: null };
const hire: Event = { source: 'human', kind: 'hire', task: TASK, worker: 'nova' };
const change = (state: 'open' | 'merged', at = 1000): Event => ({
  source: 'webhook',
  kind: 'change',
  repo: REPO,
  headRepo: REPO,
  number: 7,
  branch: `aw/${TASK}`,
  author: 'nova',
  state,
  headSha: HEAD,
  at,
});
const green: Event = {
  source: 'webhook',
  kind: 'check',
  repo: REPO,
  headSha: HEAD,
  name: 'ci',
  state: 'success',
  at: 1001,
};
const review = (verdict: 'approve' | 'changes'): Event => ({
  source: 'webhook',
  kind: 'review',
  repo: REPO,
  number: 7,
  reviewer: 'vega',
  verdict,
  headSha: HEAD,
  at: 1002,
});
const second: Event[] = [
  { source: 'human', kind: 'order', task: 'alpha/box-two', shipment: null },
  { source: 'human', kind: 'hire', task: 'alpha/box-two', worker: 'vega' },
  { source: 'human', kind: 'cancel', task: 'alpha/box-two' },
];

const atBelt = [...staff, order];
const atCode = [...atBelt, hire];
const atTest = [...atCode, change('open')];
const atQc = [...atTest, green];
const atChanges = [...atQc, review('changes')];
const atMerge = [...atQc, review('approve')];
const atShipped = [...atMerge, change('merged', 2000)];
const STAGES: readonly [string, readonly Event[], string][] = [
  ['belt', atBelt, 'ORDER'],
  ['code', atCode, 'CODE'],
  ['test', atTest, 'TEST'],
  ['qc', atQc, 'QC'],
  ['changes', atChanges, 'QC'],
  ['merge', atMerge, 'MERGE'],
  ['shipped', atShipped, 'SHIPPING'],
];

const snap = (events: readonly Event[], more: Partial<SnapshotLike> = {}): SnapshotLike => ({
  rev: events.length,
  state: run(events),
  ...more,
});
const fileFor = (snapshot: SnapshotLike, name: string): WorkerFile => {
  const file = fileOf(snapshot, name);
  if (file === null) throw new Error(`no file for ${name}`);
  return file;
};
/** Every box is at one station: it is drawn once, and every file that names it shows that station. */
const stationProblems = (snapshot: SnapshotLike): readonly string[] => {
  const view = floorView(snapshot);
  const ids = view.boxes.map((box) => box.id);
  const problems = ids.filter((id, at) => ids.indexOf(id) !== at).map((id) => `box ${id} is drawn twice`);
  for (const worker of view.workers) {
    const file = fileOf(snapshot, worker.name, view);
    const box = view.boxes.find((one) => one.id === file?.task);
    if (file !== null && file.task !== null && (box === undefined || box.station !== file.station))
      problems.push(`${worker.name}'s file puts ${file.task} at ${file.station}, the floor at ${box?.station}`);
  }
  return problems;
};
const html = (node: Parameters<typeof renderToStaticMarkup>[0]): string => renderToStaticMarkup(node);
const escaped = (text: string): string => text.replace(/'/g, '&#x27;');

describe('a box is at exactly one station', () => {
  it.each(STAGES)(
    '%s: the file of the worker who holds the box shows the station the floor draws it at',
    (_n, events, station) => {
      const snapshot = snap(events);
      const view = floorView(snapshot);
      expect(view.boxes.filter((box) => box.id === TASK)).toHaveLength(1);
      expect(view.boxes[0]?.station).toBe(station);
      const holder = view.workers.find((worker) => worker.task === TASK);
      if (holder === undefined) return;
      expect(fileFor(snapshot, holder.name).station).toBe(station);
      expect(stationProblems(snapshot)).toEqual([]);
    },
  );

  it('the author and the reviewer name the same box at the same station', () => {
    const snapshot = snap(atQc);
    const [nova, vega] = [fileFor(snapshot, 'nova'), fileFor(snapshot, 'vega')];
    expect([nova.task, vega.task]).toEqual([TASK, TASK]);
    expect([nova.station, vega.station]).toEqual(['QC', 'QC']);
  });

  it('holds for any run of events, in any order', () => {
    const pool = [
      ...staff,
      order,
      hire,
      change('open'),
      green,
      review('changes'),
      review('approve'),
      change('merged', 2000),
      ...second,
    ];
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...pool), { maxLength: 14 }), (events) => {
        expect(stationProblems(snap(events))).toEqual([]);
      }),
      { numRuns: 150 },
    );
  });

  it('a scrapped box has no station and the file says so', () => {
    const snapshot = snap([...atBelt, { source: 'human', kind: 'cancel', task: TASK }]);
    expect(stationProblems(snapshot)).toEqual([]);
    expect(floorView(snapshot).boxes[0]).toMatchObject({ station: null, stamp: 'SCRAPPED' });
  });
});

describe('the keys and the links', () => {
  const names = ['nova', 'vega', 'zed'];
  it('key n is the nth worker of the crew list and no other key opens a file', () => {
    expect(workerForKey('1', names)).toBe('nova');
    expect(workerForKey('3', names)).toBe('zed');
    expect(workerForKey('4', names)).toBeNull();
    expect(workerForKey('0', names)).toBeNull();
    expect(workerForKey('a', names)).toBeNull();
    expect(workerForKey('12', names)).toBeNull();
  });

  it('keeps the language of the page, names the worker and forgets a tab', () => {
    const href = workerHref('?lang=th&tab=sandbox', 'nova');
    expect(href).toBe('?lang=th&worker=nova#/worker');
    expect(workerOf(href.slice(0, href.indexOf('#')))).toBe('nova');
    expect(workerHref('?lang=th&worker=nova', 'vega', 'order')).toBe('?lang=th&worker=vega&tab=order#/worker');
    expect(floorHref('?lang=th&worker=nova&tab=order')).toBe('?lang=th#/');
    expect(floorHref('?worker=nova')).toBe('#/');
  });

  it('reads a tab from the address and falls back to the terminal', () => {
    for (const tab of TABS) expect(tabOf(tab)).toBe(tab);
    expect(tabOf('shell')).toBe('terminal');
    expect(tabOf(null)).toBe('terminal');
  });
});

const cage = (id: string, worker: string, task: string) => ({ id, worker, task, container: `c-${id}`, workdir: '/h' });
const denial = (host: string, agent: string, count = 1) => ({
  host,
  port: 443,
  agent,
  reason: 'not-allowlisted',
  at: '2026-12-03T00:00:00.000Z',
  count,
  lastAt: '2026-12-03T00:00:00.000Z',
});

describe('the terminal tab', () => {
  const snapshot = snap(atCode, { cages: [cage('c1', 'nova', TASK), cage('c2', 'vega', 'alpha/box-two')] });

  it('offers only the cages of this worker', () => {
    expect(fileFor(snapshot, 'nova').cages.map((one) => one.cage)).toEqual(['c1']);
    expect(fileFor(snapshot, 'vega').cages.map((one) => one.cage)).toEqual(['c2']);
  });

  it('says there is no terminal for a worker with no cage, and starts none', () => {
    const file = fileFor(snap(atCode, { cages: [] }), 'nova');
    const text = html(
      createElement(TerminalTab, {
        file,
        picked: null,
        attempt: 0,
        status: { phase: 'connecting' },
        onPick: () => {},
        onStatus: () => {},
        onReopen: () => {},
      }),
    );
    expect(text).toContain('data-testid="worker-no-cage"');
    expect(text).not.toContain('data-terminal');
  });

  it('puts the terminal pane of the cage on the page', () => {
    const text = html(
      createElement(TerminalTab, {
        file: fileFor(snapshot, 'nova'),
        picked: null,
        attempt: 0,
        status: { phase: 'connecting' },
        onPick: () => {},
        onStatus: () => {},
        onReopen: () => {},
      }),
    );
    expect(text).toContain('data-terminal="connecting"');
    expect(text).not.toContain('data-testid="worker-no-cage"');
  });

  it('names the task on a chip for each cage when a worker holds two', () => {
    const two = snap(atCode, { cages: [cage('c1', 'nova', 'x/t1'), cage('c3', 'nova', 'x/t2')] });
    const text = html(
      createElement(TerminalTab, {
        file: fileFor(two, 'nova'),
        picked: 'c3',
        attempt: 0,
        status: { phase: 'connecting' },
        onPick: () => {},
        onStatus: () => {},
        onReopen: () => {},
      }),
    );
    expect(text.match(/data-cage="/g)).toHaveLength(2);
    expect(text).toMatch(/aria-pressed="true"[^>]*data-cage="c3"/);
  });
});

describe('the sandbox tab', () => {
  const open = (host: string, agent: string, allow = true) => ({
    kind: 'website',
    site: `${host}:443`,
    host,
    port: 443,
    agent,
    count: 2,
    allow,
  });

  it('lists only what this worker tried, with its tries summed', () => {
    const snapshot = snap(atCode, {
      denials: [denial('a.example', 'nova', 3), denial('b.example', 'vega', 9), denial('a.example', 'nova', 2)],
      actions: [open('a.example', 'nova')],
    });
    expect(fileFor(snapshot, 'nova').sites.map((site) => [site.site, site.tries])).toEqual([['a.example:443', 5]]);
    expect(fileFor(snapshot, 'vega').sites.map((site) => site.site)).toEqual(['b.example:443']);
  });

  it('gives Allow and Dismiss to a blocked site and nothing to one with no open item', () => {
    const snapshot = snap(atCode, {
      denials: [denial('a.example', 'nova'), denial('b.example', 'nova', 4)],
      actions: [open('a.example', 'nova')],
    });
    const [first, second] = fileFor(snapshot, 'nova').sites;
    expect(second?.site).toBe('a.example:443');
    expect([second?.state, second?.commands.map((c) => c.op)]).toEqual(['blocked', ['allow', 'dismiss']]);
    expect([first?.state, first?.commands]).toEqual(['noItem', []]);
  });

  it('keeps a site blocked for every worker it refused, though the one open item names only the last', () => {
    const snapshot = snap(atCode, {
      denials: [denial('shared.example', 'nova', 3), denial('shared.example', 'vega')],
      actions: [open('shared.example', 'vega')],
    });
    for (const name of ['nova', 'vega']) {
      const [row] = fileFor(snapshot, name).sites;
      expect([name, row?.state, row?.commands.map((c) => c.op)]).toEqual([name, 'blocked', ['allow', 'dismiss']]);
    }
  });

  it('finds the open item of a site HQ files under another spelling, and dismisses it by that name', () => {
    const filed = '"10.0.0.7:443"';
    const snapshot = snap(atCode, {
      denials: [denial('10.0.0.7', 'nova'), denial('Dotted.example.', 'nova')],
      actions: [{ ...open('10.0.0.7', 'nova', false), site: filed }, open('dotted.example', 'nova')],
    });
    const rows = fileFor(snapshot, 'nova').sites;
    expect(rows.map((row) => row.state)).toEqual(['blocked', 'blocked']);
    expect(rows.find((row) => row.host === '10.0.0.7')?.commands).toEqual([
      { op: 'dismiss', path: '/api/actions/dismiss', body: { site: filed } },
    ]);
  });

  it('offers no Allow for a denial that no Allow can fix', () => {
    const snapshot = snap(atCode, {
      denials: [denial('a.example', 'nova')],
      actions: [open('a.example', 'nova', false)],
    });
    expect(fileFor(snapshot, 'nova').sites[0]?.commands.map((c) => c.op)).toEqual(['dismiss']);
  });

  it('sends the host and port to Allow, as the Action items screen does', () => {
    const snapshot = snap(atCode, { denials: [denial('a.example', 'nova')], actions: [open('a.example', 'nova')] });
    expect(fileFor(snapshot, 'nova').sites[0]?.commands[0]).toEqual({
      op: 'allow',
      path: '/api/actions/allow',
      body: { host: 'a.example', port: 443 },
    });
  });

  it('draws the buttons of a blocked site and a notice for a paused worker', () => {
    const snapshot = snap(atCode, {
      denials: [denial('a.example', 'nova')],
      actions: [open('a.example', 'nova')],
      paused: ['nova'],
    });
    const text = html(createElement(SandboxTab, { file: fileFor(snapshot, 'nova'), onRun: () => {}, failed: null }));
    expect(text).toContain('data-op="allow"');
    expect(text).toContain('data-op="dismiss"');
    expect(text).toContain('data-testid="worker-paused"');
    const none = html(
      createElement(SandboxTab, { file: fileFor(snap(atCode), 'nova'), onRun: () => {}, failed: 'no' }),
    );
    expect(none).toContain('data-testid="worker-no-sites"');
    expect(none).toContain('role="alert"');
  });
});

describe('the other tabs and the profile', () => {
  it('shows the order, its PR and its checks, and says what is not collected', () => {
    const file = fileFor(
      snap(atQc, { mode: { rounds: { [TASK]: 1 }, usage: {}, red: {}, jobs: [], reviewGap: null } }),
      'nova',
    );
    expect(file.order).toMatchObject({ task: TASK, branch: `aw/${TASK}`, pr: { number: 7 }, rounds: 1 });
    expect(file.order?.checks).toEqual([{ name: 'ci', state: 'success' }]);
    const text = html(createElement(OrderTab, { file }));
    expect(text).toContain('#7');
    expect(text).toContain(escaped(i18n.t('worker.order.doneWhenNone')));
  });

  it('never makes up an energy bar', () => {
    const file = fileFor(snap(atCode), 'nova');
    const text = html(createElement(Stats, { file }));
    expect(text).toContain(escaped(i18n.t('worker.stats.energyNone')));
    expect(text).not.toMatch(/\d+ ?%/);
    expect(file.tokens).toBeNull();
  });

  it('adds up the tokens HQ has read for the order', () => {
    const usage = { inputTokens: 10, outputTokens: 4, cacheReadTokens: 0, cacheCreationTokens: 0, webRequests: 0 };
    const file = fileFor(
      snap(atCode, {
        mode: { rounds: {}, usage: { [TASK]: [usage, null, usage] }, red: {}, jobs: [], reviewGap: null },
      }),
      'nova',
    );
    expect(file.tokens).toEqual({ input: 20, output: 8 });
  });

  it('lists refusals and review verdicts as messages', () => {
    const snapshot = snap(atChanges, { blocked: [{ worker: 'nova', tool: 'curl', detail: 'x.example', at: 1 }] });
    const notes = fileFor(snapshot, 'nova').notes;
    expect(notes.map((note) => [note.from, note.kind])).toEqual([
      ['HQ', 'refused'],
      ['vega', 'review'],
    ]);
    const text = html(createElement(MessagesTab, { notes, lang: 'en' }));
    expect(text).toContain('Refused: curl (x.example)');
    expect(text).toContain('Asked for changes.');
    expect(fileFor(snap(atCode), 'nova').notes).toEqual([]);
  });

  it('draws four tabs and marks the open one', () => {
    const counts = { terminal: 0, order: 0, sandbox: 2, messages: 0 };
    const text = html(createElement(TabBar, { tab: 'sandbox', counts, onPick: () => {} }));
    expect(text.match(/role="tab"/g)).toHaveLength(4);
    expect(text.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(text).toMatch(/aria-selected="true"[^>]*data-tab="sandbox"/);
    expect(text).toContain('Sandbox · 2');
  });

  it('knows no file for a name that is not on the crew', () => {
    expect(fileOf(snap(atCode), 'nobody')).toBeNull();
  });
});
