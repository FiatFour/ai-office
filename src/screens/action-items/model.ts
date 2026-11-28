import { floorView, type SnapshotLike } from '../../floor/model.ts';

export const FILTERS = ['all', 'website', 'decision', 'key', 'review'] as const;
export type Filter = (typeof FILTERS)[number];
export type Category = Exclude<Filter, 'all'>;

type Note = 'closed_unmerged' | 'round_limit' | 'checks_failed' | 'alert' | 'job_failed';

interface Common {
  readonly key: string;
  readonly worker: string | null;
}

export type Ticket = Common &
  (
    | {
        readonly kind: 'website';
        readonly site: string;
        readonly host: string;
        readonly port: number;
        readonly count: number;
        /** False for a denial no Allow can fix, such as a TLS name that differs from the host it connected to. */
        readonly allow: boolean;
        readonly paused: boolean;
      }
    | { readonly kind: 'paused'; readonly worker: string; readonly last: string | null }
    | { readonly kind: 'ready_to_merge'; readonly task: string; readonly url: string | null }
    | {
        readonly kind: Note;
        readonly task: string | null;
        readonly detail: string;
        readonly url: string | null;
        /** `owner/repo#n`, for a PR HQ names without an address. */
        readonly ref: string | null;
      }
  );

export const CATEGORY: Record<Ticket['kind'], Category> = {
  paused: 'decision',
  website: 'website',
  ready_to_merge: 'review',
  closed_unmerged: 'decision',
  round_limit: 'decision',
  checks_failed: 'decision',
  alert: 'decision',
  job_failed: 'decision',
};

const webUrl = (url: string | null): string | null => (url !== null && /^https?:\/\//i.test(url) ? url : null);

/** One ticket per item the floor counts, so the HUD number and this list cannot differ. */
export const ticketsOf = (snapshot: SnapshotLike): readonly Ticket[] => {
  const paused = new Set(snapshot.paused ?? []);
  return floorView(snapshot).actions.flatMap((item): readonly Ticket[] => {
    const { key, kind, worker, source } = item;
    if (kind === 'paused') {
      if (worker === null) return [];
      const last = snapshot.blocked?.findLast((attempt) => attempt.worker === worker);
      return [{ key, kind, worker, last: last === undefined ? null : `${last.tool} (${last.detail})` }];
    }
    if (kind === 'website') {
      const { site, host, port, agent, count, allow } = source ?? {};
      if (site === undefined || host === undefined || port === undefined) return [];
      return [
        {
          key,
          kind,
          worker: agent ?? null,
          site,
          host,
          port,
          count: count ?? 1,
          allow: allow === true,
          paused: agent !== undefined && paused.has(agent),
        },
      ];
    }
    const url = webUrl(item.url);
    if (kind === 'ready_to_merge') return item.task === null ? [] : [{ key, kind, worker, task: item.task, url }];
    const detail = kind === 'job_failed' ? `${source?.job ?? ''}: ${source?.error ?? ''}` : (item.detail ?? '');
    return [{ key, kind, worker, task: item.task, detail, url, ref: url === null ? item.url : null }];
  });
};

export const shown = (tickets: readonly Ticket[], filter: Filter): readonly Ticket[] =>
  filter === 'all' ? tickets : tickets.filter((ticket) => CATEGORY[ticket.kind] === filter);

export type Command =
  | { readonly op: 'allow'; readonly path: '/api/actions/allow'; readonly body: { host: string; port: number } }
  | { readonly op: 'dismiss'; readonly path: '/api/actions/dismiss'; readonly body: { site: string } }
  | { readonly op: 'resume'; readonly path: '/api/workers/resume'; readonly body: { worker: string } };

/**
 * The buttons of a ticket, each with the one request it sends. Allow opens a website and nothing else: it never resumes
 * a worker (ADR 0004), so a paused worker keeps its own ticket and its own button.
 */
export const commandsOf = (ticket: Ticket): readonly Command[] => {
  if (ticket.kind === 'paused') return [{ op: 'resume', path: '/api/workers/resume', body: { worker: ticket.worker } }];
  if (ticket.kind !== 'website') return [];
  const dismiss: Command = { op: 'dismiss', path: '/api/actions/dismiss', body: { site: ticket.site } };
  if (!ticket.allow) return [dismiss];
  return [{ op: 'allow', path: '/api/actions/allow', body: { host: ticket.host, port: ticket.port } }, dismiss];
};

/** Returns why HQ refused, or null. */
export const send = async (command: Command, ask: typeof fetch = fetch): Promise<string | null> => {
  try {
    const res = await ask(command.path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(command.body),
    });
    if (res.ok) return null;
    const answer = (await res.json().catch(() => null)) as { error?: string } | null;
    return answer?.error ?? `HTTP ${res.status}`;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
