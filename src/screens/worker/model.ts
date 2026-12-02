import type { CheckState, State, Verdict } from '@agent-works/core';
import {
  type BoxView,
  type FloorView,
  floorView,
  type Mood,
  type SnapshotLike,
  type Stamp,
  type StationLabel,
} from '../../floor/model.ts';
import { type Command, commandsOf } from '../action-items/model.ts';
import { type Target, targetsOf } from '../terminal/model.ts';

export const TABS = ['terminal', 'order', 'sandbox', 'messages'] as const;
export type Tab = (typeof TABS)[number];

export const tabOf = (raw: string | null): Tab => TABS.find((tab) => tab === raw) ?? 'terminal';

/** Where a worker's file opens. The floor and the file link to each other through these two. */
export const workerHref = (search: string, worker: string): string => {
  const query = new URLSearchParams(search);
  query.set('worker', worker);
  query.delete('tab');
  return `?${query}#/worker`;
};

export const floorHref = (search: string): string => {
  const query = new URLSearchParams(search);
  query.delete('worker');
  query.delete('tab');
  const text = query.toString();
  return text === '' ? '#/' : `?${text}#/`;
};

export const workerOf = (search: string): string | null => new URLSearchParams(search).get('worker');

/** Key 1 to 9 is the nth worker on the crew list, the order the floor lists them in. */
export const workerForKey = (key: string, names: readonly string[]): string | null =>
  /^[1-9]$/.test(key) ? (names[Number(key) - 1] ?? null) : null;

export interface SiteRow {
  readonly site: string;
  readonly host: string;
  readonly port: number;
  readonly tries: number;
  /** `blocked` has an open item that Allow or Dismiss answers. `answered` is a site a person already dealt with. */
  readonly state: 'blocked' | 'answered';
  readonly commands: readonly Command[];
}

export interface Note {
  readonly key: string;
  readonly from: string;
  readonly at: number | null;
  readonly kind: 'refused' | 'review';
  readonly text: string;
}

export interface OrderView {
  readonly task: string;
  readonly shipment: string;
  readonly branch: string | null;
  readonly pr: { readonly number: number; readonly state: string } | null;
  readonly checks: readonly { readonly name: string; readonly state: CheckState }[];
  readonly reviews: readonly { readonly reviewer: string; readonly verdict: Verdict }[];
  readonly rounds: number | null;
  readonly red: readonly string[];
}

export interface Tokens {
  readonly input: number;
  readonly output: number;
}

export interface WorkerFile {
  readonly name: string;
  readonly position: number;
  readonly mood: Mood;
  readonly task: string | null;
  /** The station of the worker's box, read from the same `floorView` the floor draws it from. */
  readonly station: StationLabel | null;
  readonly stamp: Stamp | null;
  readonly cages: readonly Target[];
  readonly paused: boolean;
  readonly order: OrderView | null;
  readonly sites: readonly SiteRow[];
  readonly notes: readonly Note[];
  /** `null` when HQ has read no usage for the task: the agent's context window is never read. */
  readonly tokens: Tokens | null;
}

const orderOf = (state: State, mode: SnapshotLike['mode'], task: string): OrderView | null => {
  const box = state.boxes[task];
  if (box === undefined) return null;
  const change = 'pr' in box ? state.changes[box.pr] : undefined;
  const checks = change === undefined ? {} : (state.checks[`${change.repo}|${change.head.v}`] ?? {});
  const reviews = change === undefined ? {} : (state.reviews[`${change.repo}#${change.number}|${change.head.v}`] ?? {});
  return {
    task,
    shipment: box.shipment,
    branch: change?.branch ?? null,
    pr: change === undefined ? null : { number: change.number, state: change.state },
    checks: Object.entries(checks)
      .map(([name, stamped]) => ({ name, state: stamped.v }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    reviews: Object.entries(reviews)
      .map(([reviewer, stamped]) => ({ reviewer, verdict: stamped.v }))
      .sort((a, b) => a.reviewer.localeCompare(b.reviewer)),
    rounds: mode?.rounds[task] ?? null,
    red: mode?.red[task] ?? [],
  };
};

const sitesOf = (snapshot: SnapshotLike, name: string): readonly SiteRow[] => {
  const open = new Map(
    (snapshot.actions ?? []).flatMap((action) =>
      action.kind === 'website' && action.agent === name && action.site !== undefined
        ? [[action.site, action] as const]
        : [],
    ),
  );
  const rows = new Map<string, SiteRow>();
  for (const denial of snapshot.denials ?? []) {
    if (denial.agent !== name) continue;
    const site = `${denial.host}:${denial.port}`;
    const item = open.get(site);
    const row: SiteRow = {
      site,
      host: denial.host,
      port: denial.port,
      tries: (rows.get(site)?.tries ?? 0) + denial.count,
      state: item === undefined ? 'answered' : 'blocked',
      commands:
        item === undefined
          ? []
          : commandsOf({
              key: `website:${site}`,
              kind: 'website',
              worker: name,
              site,
              host: denial.host,
              port: denial.port,
              count: item.count ?? denial.count,
              allow: item.allow === true,
              paused: (snapshot.paused ?? []).includes(name),
            }),
    };
    rows.set(site, row);
  }
  return [...rows.values()].sort((a, b) => b.tries - a.tries || a.site.localeCompare(b.site));
};

const notesOf = (snapshot: SnapshotLike, name: string, order: OrderView | null): readonly Note[] => [
  ...(snapshot.blocked ?? [])
    .filter((attempt) => attempt.worker === name)
    .map(
      (attempt, index): Note => ({
        key: `refused:${index}`,
        from: 'HQ',
        at: attempt.at ?? null,
        kind: 'refused',
        text: `${attempt.tool} (${attempt.detail})`,
      }),
    ),
  ...(order?.reviews ?? []).map(
    (review): Note => ({
      key: `review:${review.reviewer}`,
      from: review.reviewer,
      at: null,
      kind: 'review',
      text: review.verdict,
    }),
  ),
];

/** One worker's file, or `null` for a name the floor does not list. */
export const fileOf = (
  snapshot: SnapshotLike,
  name: string,
  view: FloorView = floorView(snapshot),
): WorkerFile | null => {
  const index = view.workers.findIndex((worker) => worker.name === name);
  const worker = view.workers[index];
  if (worker === undefined) return null;
  const box: BoxView | undefined = view.boxes.find((one) => one.id === worker.task);
  const order = worker.task === null ? null : orderOf(snapshot.state, snapshot.mode, worker.task);
  const used = worker.task === null ? undefined : snapshot.mode?.usage[worker.task];
  const jobs = (used ?? []).filter((usage) => usage !== null);
  return {
    name,
    position: index + 1,
    mood: worker.mood,
    task: worker.task,
    station: worker.station,
    stamp: box?.stamp ?? null,
    cages: targetsOf(snapshot.cages ?? []).filter((target) => target.worker === name),
    paused: (snapshot.paused ?? []).includes(name),
    order,
    sites: sitesOf(snapshot, name),
    notes: notesOf(snapshot, name, order),
    tokens:
      jobs.length === 0
        ? null
        : {
            input: jobs.reduce((sum, usage) => sum + usage.inputTokens, 0),
            output: jobs.reduce((sum, usage) => sum + usage.outputTokens, 0),
          },
  };
};
