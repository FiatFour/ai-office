import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '../floor/i18n.ts';
import { floorView, type SnapshotActionLike, type SnapshotLike } from '../floor/model.ts';
import { commandsOf, send, shown, type Ticket, ticketsOf } from '../screens/action-items/model.ts';
import { Board, type BoardProps, ShortBrief } from '../screens/action-items/view.tsx';
import type { Brief } from '../screens/merge-brief/model.ts';

const website = (host: string, allow: boolean | undefined, agent = 'nova'): SnapshotActionLike => ({
  kind: 'website',
  site: `${host}:443`,
  host,
  port: 443,
  agent,
  count: 2,
  ...(allow === undefined ? {} : { allow }),
});

const snapshotOf = (more: Partial<SnapshotLike> = {}): SnapshotLike => ({
  rev: 1,
  state: { boxes: {}, changes: {}, reviews: {}, checks: {}, staff: { nova: {} } } as never,
  ...more,
});

const FULL = snapshotOf({
  paused: ['nova'],
  blocked: [
    { worker: 'nova', tool: 'CONNECT a.example:443', detail: 'not-allowlisted' },
    { worker: 'vega', tool: 'CONNECT z.example:443', detail: 'not-allowlisted' },
  ],
  actions: [
    website('a.example', true),
    website('fronted.example', false, 'vega'),
    { kind: 'ready_to_merge', task: 'alpha/t2', url: 'https://github.com/acme/app/pull/1#issuecomment-7' },
    { kind: 'round_limit', task: 'alpha/t1', url: 'acme/app#2' },
    { kind: 'job_failed', task: 'alpha/t3', job: 'author', error: 'boom' },
  ],
});

const only = <K extends Ticket['kind']>(tickets: readonly Ticket[], kind: K) =>
  tickets.filter((ticket): ticket is Ticket & { kind: K } => ticket.kind === kind);

const render = (snapshot: SnapshotLike, more: Partial<BoardProps> = {}) =>
  renderToStaticMarkup(
    createElement(Board, {
      tickets: ticketsOf(snapshot),
      filter: 'all',
      onFilter: () => {},
      onRun: () => {},
      busy: new Set<string>(),
      errors: {},
      search: '?lang=en',
      brief: (task) => `brief of ${task}`,
      ...more,
    }),
  );

const ticketMarkup = (html: string, key: string): string =>
  new RegExp(`<li[^>]*data-ticket="${key}"[\\s\\S]*?</li>`).exec(html)?.[0] ?? '';
const opsIn = (html: string): string[] => [...html.matchAll(/data-op="(\w+)"/g)].map((match) => match[1] as string);

beforeAll(async () => {
  await initI18n('en');
});

describe('tickets', () => {
  it('holds one ticket per item the HUD counts, paused workers first', () => {
    const tickets = ticketsOf(FULL);
    expect(tickets).toHaveLength(floorView(FULL).actions.length);
    expect(tickets.map((ticket) => ticket.kind)).toEqual([
      'paused',
      'website',
      'website',
      'ready_to_merge',
      'round_limit',
      'job_failed',
    ]);
    expect(floorView(FULL).workers.find((worker) => worker.name === 'nova')?.mood).toBe('needs');
  });

  it('sorts them under the filters', () => {
    const tickets = ticketsOf(FULL);
    expect(shown(tickets, 'website')).toHaveLength(2);
    expect(shown(tickets, 'decision').map((ticket) => ticket.kind)).toEqual(['paused', 'round_limit', 'job_failed']);
    expect(shown(tickets, 'review').map((ticket) => ticket.kind)).toEqual(['ready_to_merge']);
    expect(shown(tickets, 'key')).toEqual([]);
  });

  it('names the last blocked attempt of the paused worker, and says what a failed job said', () => {
    const tickets = ticketsOf(FULL);
    expect(only(tickets, 'paused')[0]?.last).toBe('CONNECT a.example:443 (not-allowlisted)');
    expect(only(tickets, 'job_failed')[0]?.detail).toBe('author: boom');
  });

  it('links only to a web address, and names a PR that HQ gives without one', () => {
    expect(only(ticketsOf(FULL), 'round_limit')[0]).toMatchObject({ url: null, ref: 'acme/app#2' });
    const html = render(FULL);
    expect(html).not.toContain('href="acme/app#2"');
    expect(ticketMarkup(html, 'ready_to_merge:alpha/t2')).toContain('#/merge-brief');
    expect(ticketMarkup(html, 'ready_to_merge:alpha/t2')).toContain('brief of alpha/t2');
  });
});

describe('the buttons', () => {
  const tickets = ticketsOf(FULL);

  it('Allow sends one request, to allow, and none that resumes', async () => {
    const allow = commandsOf(only(tickets, 'website')[0] as Ticket).filter((command) => command.op === 'allow');
    expect(allow).toEqual([{ op: 'allow', path: '/api/actions/allow', body: { host: 'a.example', port: 443 } }]);
    const sent: string[] = [];
    await send(
      allow[0] as never,
      (async (path: string) => {
        sent.push(path);
        return new Response('{}');
      }) as typeof fetch,
    );
    expect(sent).toEqual(['/api/actions/allow']);
  });

  it('only a paused ticket resumes', () => {
    const paths = tickets.flatMap((ticket) => commandsOf(ticket).map((command) => [ticket.kind, command.path]));
    expect(paths.filter(([, path]) => path === '/api/workers/resume')).toEqual([['paused', '/api/workers/resume']]);
    expect(commandsOf(only(tickets, 'paused')[0] as Ticket)[0]?.body).toEqual({ worker: 'nova' });
  });

  it('a fronting host gets no Allow button, and neither does an item that does not say allow', () => {
    const html = render(FULL);
    expect(opsIn(ticketMarkup(html, 'website:a.example:443'))).toEqual(['allow', 'dismiss']);
    expect(opsIn(ticketMarkup(html, 'website:fronted.example:443'))).toEqual(['dismiss']);
    expect(ticketMarkup(html, 'website:fronted.example:443')).toContain('No Allow');
    expect(opsIn(render(snapshotOf({ actions: [website('x.example', undefined)] })))).toEqual(['dismiss']);
  });

  it('tells a paused worker apart on its website ticket', () => {
    const html = render(FULL);
    expect(ticketMarkup(html, 'website:a.example:443')).toContain('Allow does not resume it');
    expect(ticketMarkup(html, 'website:fronted.example:443')).not.toContain('Allow does not resume it');
  });

  it('are disabled while their request runs, and show why HQ refused', async () => {
    const key = 'paused:nova';
    const html = render(FULL, { busy: new Set([key]), errors: { [key]: 'no container engine' } });
    expect(ticketMarkup(html, key)).toContain('disabled=""');
    expect(ticketMarkup(html, key)).toContain('HQ did not do it: no container engine');
    const refuse = (async () => new Response('{"error":"nope"}', { status: 400 })) as typeof fetch;
    expect(await send(commandsOf(only(tickets, 'paused')[0] as Ticket)[0] as never, refuse)).toBe('nope');
    const gone = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    expect(await send(commandsOf(only(tickets, 'paused')[0] as Ticket)[0] as never, gone)).toBe('offline');
  });
});

describe('empty and brief', () => {
  it('says all clear only when nothing at all waits, and that HQ cannot ask for keys', () => {
    expect(render(snapshotOf())).toContain('ALL CLEAR');
    expect(render(FULL, { filter: 'key' })).not.toContain('ALL CLEAR');
    expect(render(snapshotOf(), { filter: 'key' })).toContain('cannot ask for API keys');
  });

  it('shows the short brief rows, and says so when there is none', () => {
    const brief = {
      risk: { level: 'LOW', reason: 'UI only' },
      files: { state: 'collected', count: 2, added: 3, deleted: 1, list: [] },
      checks: [{ name: 'ci' }],
      approvals: { required: 1, by: ['vega'] },
      rounds: 2,
      beforeMerge: { state: 'not_collected', reason: 'x' },
      howToCheck: { state: 'collected', lines: ['Open /pricing'] },
    } as unknown as Brief;
    const html = renderToStaticMarkup(
      createElement(ShortBrief, { page: { phase: 'read', answer: { state: 'brief', brief } } }),
    );
    for (const text of ['LOW · UI only', '2 files · +3 −1', '>ci<', 'vega ✓ · 2 rounds', 'No step', 'Open /pricing'])
      expect(html).toContain(text);
    expect(renderToStaticMarkup(createElement(ShortBrief, { page: { phase: 'none' } }))).toContain('not available');
  });
});
