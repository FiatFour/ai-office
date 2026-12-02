import { setTimeout as sleep } from 'node:timers/promises';
import {
  type AlertReason,
  type Box,
  branchOf,
  type Change,
  type CommandKind,
  type Event,
  factoryOf,
  type State,
  type TaskId,
  toLogin,
  type Verdict,
} from '@agent-works/core';
import { AgentRefused, type AgentRuntime, type RuntimeId, type Ticket, type Usage } from '../agents/runtime.ts';
import { BlockedSites } from '../blocked.ts';
import { briefMarker, mergeBrief, type ReviewRound, renderBrief } from '../brief/merge-brief.ts';
import { InvalidEvent } from '../events.ts';
import {
  type ChangeFact,
  type ChangeSnapshot,
  type CheckFailure,
  type CommentFact,
  DROPPED_MARK,
  type GitHost,
  HostError,
  type LineComment,
  type ReviewDraft,
  type ReviewFact,
  redChecks,
  toPoll,
} from '../githost/host.ts';
import { inlineCode, plainLine, quoteBlock, TASK_ID, unquote } from '../githost/sanitize.ts';
import { factoryLabel, routeChange } from '../githost/watch.ts';
import type { Executor } from '../hq.ts';
import { type Denial, NOT_ALLOWLISTED } from '../sandbox/firewall.ts';
import { siteOf } from '../sandbox/site.ts';
import { canonicalJson } from '../store/atomic.ts';
import type { LoggedEvent, OutboxEntry } from '../store/store.ts';

export interface HqPort {
  state(): State;
  ingest(event: Event): void;
  outbox(): readonly OutboxEntry[];
  events(after: number): readonly LoggedEvent[];
  changed(): void;
  paused(worker: string): boolean;
}

export type ActionItem =
  | { readonly kind: 'ready_to_merge'; readonly task: TaskId; readonly url: string; readonly brief: string }
  | { readonly kind: 'round_limit'; readonly task: TaskId; readonly url: string; readonly fixRounds: number }
  | {
      readonly kind: 'checks_failed';
      readonly task: TaskId;
      readonly url: string;
      readonly fixRounds: number;
      readonly checks: readonly string[];
    }
  | {
      readonly kind: 'website';
      readonly site: string;
      readonly host: string;
      readonly port: number;
      readonly agent: string;
      readonly count: number;
      readonly allow: boolean;
    }
  | { readonly kind: 'alert'; readonly reason: AlertReason; readonly subject: string }
  | { readonly kind: 'job_failed'; readonly task: TaskId; readonly job: string; readonly error: string };

export interface ModeView {
  readonly rounds: Readonly<Record<TaskId, number>>;
  readonly usage: Readonly<Record<TaskId, readonly (Usage | null)[]>>;
  /** The checks that are red on the current head of each task. */
  readonly red: Readonly<Record<TaskId, readonly string[]>>;
  readonly jobs: readonly string[];
  readonly reviewGap: string | null;
}

export interface Mode {
  readonly executors: Partial<Record<CommandKind, Executor>>;
  actions(): ActionItem[];
  view(): ModeView;
  route(method: string, path: string, body: () => Promise<unknown>): Promise<unknown> | undefined;
  noteDenial(denial: Denial): void;
  wake(): void;
  start(): void;
  close(): Promise<void>;
}

export type ModeFactory = (hq: HqPort) => Mode;

export interface EgressControl {
  allow(site: string): Promise<void>;
}

export interface CagesOptions {
  readonly host: GitHost;
  readonly reviewHost?: GitHost;
  readonly repo: string;
  readonly base: string;
  readonly tickets: Readonly<Record<TaskId, Ticket>>;
  readonly author: string;
  readonly reviewer: string;
  readonly workers: Readonly<Record<string, AgentRuntime>>;
  readonly egress?: EgressControl;
  readonly pollMs?: number;
  readonly roundLimit?: number;
  readonly maxFailures?: number;
  readonly settleMs?: number;
  readonly reviewRetryMs?: number;
  readonly onJobFailed?: (task: TaskId, error: unknown) => void;
}

const ROUND_LIMIT = 3;

interface FixJob<K extends 'fix' | 'ci'> {
  readonly kind: K;
  readonly box: Box & { pr: string };
  readonly change: Change;
  readonly round: number;
}

type Job =
  | { readonly kind: 'author'; readonly box: Box; readonly round: 0 }
  | FixJob<'fix'>
  | FixJob<'ci'>
  | {
      readonly kind: 'review';
      readonly box: Box & { pr: string };
      readonly change: Change;
      readonly reviewer: string;
      readonly round: number;
    }
  | { readonly kind: 'brief'; readonly box: Box & { pr: string }; readonly change: Change };

export const REVIEW_MARK = /^<!-- agent-works:review worker=(\S+) verdict=(approve|changes|comment) -->$/m;
const REVIEW_MARKS = new RegExp(REVIEW_MARK.source, 'gm');
const reviewMarker = (worker: string, verdict: Verdict) =>
  `<!-- agent-works:review worker=${worker} verdict=${verdict} -->`;
const changeRef = (repo: string, number: number) => `${repo.toLowerCase()}#${number}`;
export const workOrder = (ticket: Ticket): string =>
  [
    `Work order ${inlineCode(ticket.id)}${ticket.url === null ? '' : `: ${inlineCode(ticket.url)}`}`,
    '',
    quoteBlock(ticket.body),
    '',
    'Opened by an Agent Works worker. HQ never merges; a person merges on the host.',
  ].join('\n');

export const changeTitle = (ticket: Ticket): string => `${ticket.id}: ${plainLine(ticket.title)}`;

export const reviewDraft = (
  head: string,
  worker: string,
  result: { readonly verdict: Verdict; readonly body: string; readonly comments: readonly LineComment[] },
): ReviewDraft => ({
  commitId: head,
  verdict: result.verdict,
  body: `${quoteBlock(result.body)}\n\n${reviewMarker(worker, result.verdict)}`,
  comments: result.comments.map((c) => ({ ...c, body: quoteBlock(c.body) })),
});

const objectOf = (raw: unknown): Record<string, unknown> => {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
    throw new InvalidEvent('the body must be a JSON object');
  return raw as Record<string, unknown>;
};

const REVIEW_POSTS = 4;

const hasOpenChange = (box: Box): box is Box & { state: 'test' | 'qc' | 'merge' } =>
  box.state === 'test' || box.state === 'qc' || box.state === 'merge';

export const cagesMode = (options: CagesOptions): ModeFactory => {
  for (const task of Object.keys(options.tickets))
    if (!TASK_ID.test(task)) throw new InvalidEvent(`the task id ${JSON.stringify(task)} is not <factory>/<task>`);
  return (hq) => {
    const { host, repo } = options;
    const reviewHost = options.reviewHost ?? host;
    const roundLimit = options.roundLimit ?? ROUND_LIMIT;
    const maxFailures = options.maxFailures ?? 3;
    const abort = new AbortController();
    const votes = new Map<string, Array<{ reviewer: string; verdict: Verdict; head: string }>>();
    const redHeads = new Map<string, Set<string>>();
    const red = new Map<string, { head: string; names: string[] }>();
    let seen = 0;
    const running = new Map<TaskId, Promise<void>>();
    const again = new Set<TaskId>();
    const failures = new Map<string, { count: number; error: string }>();
    const briefs = new Map<TaskId, { head: string; url: string; text: string }>();
    const usage = new Map<TaskId, (Usage | null)[]>();
    const denials = new BlockedSites();
    const allowed = new Set<string>();
    /** Sites a person set aside. The next denial of one brings its item back, and `denials` keeps what it learned. */
    const dismissed = new Set<string>();
    const lastPoll = new Map<string, string>();
    let timer: NodeJS.Timeout | null = null;

    const record = (ref: string, reviewer: string, verdict: Verdict, head: string) => {
      const list = votes.get(ref) ?? [];
      list.push({ reviewer: toLogin(reviewer), verdict, head });
      votes.set(ref, list);
    };
    const project = () => {
      for (const { seq, event } of hq.events(seen)) {
        seen = seq;
        if (event.source === 'webhook' && event.kind === 'review')
          record(changeRef(event.repo, event.number), event.reviewer, event.verdict, event.headSha);
        if (event.source === 'poll') {
          const ref = changeRef(event.repo, event.number);
          for (const r of event.reviews) record(ref, r.reviewer, r.verdict, event.headSha);
          if (event.checks.some((check) => check.state === 'failure'))
            redHeads.set(ref, (redHeads.get(ref) ?? new Set()).add(event.headSha));
        }
      }
    };
    /** The heads sent back to the author, for a changes verdict or a red check: both spend the one round limit. */
    const roundsOf = (change: Change): number => {
      const ref = changeRef(change.repo, change.number);
      return new Set([
        ...(votes.get(ref) ?? []).filter((v) => v.verdict === 'changes').map((v) => v.head),
        ...(redHeads.get(ref) ?? []),
      ]).size;
    };
    const redOn = (change: Change): readonly string[] => {
      const seenRed = red.get(changeRef(change.repo, change.number));
      return seenRed?.head === change.head.v ? seenRed.names : [];
    };

    const ingest = (event: Event | null) => {
      if (event !== null) hq.ingest(event);
    };
    // Red is read from the host's own answer, never from the reducer state: a poll carries the PR's time for every check,
    // so there a failure does not replace a pending check. A read that fails changes nothing here.
    const take = (snapshot: ChangeSnapshot) => {
      const event = toPoll(snapshot);
      red.set(changeRef(event.repo, event.number), { head: event.headSha, names: redChecks(snapshot) });
      const key = `${event.repo}#${event.number}`;
      const body = canonicalJson(event);
      if (lastPoll.get(key) === body) return event;
      lastPoll.set(key, body);
      ingest(event);
      return event;
    };
    const poll = async (number: number) => take(await host.snapshot(repo, number));
    const settle = async (number: number, head: string) => {
      for (let tries = 1; (await poll(number)).headSha !== head && tries < 10; tries += 1)
        await sleep(options.settleMs ?? 1000, undefined, { signal: abort.signal });
    };
    const reviewed = (state: State, change: Change, reviewer: string): boolean =>
      Object.hasOwn(state.reviews[`${change.repo}#${change.number}|${change.head.v}`] ?? {}, toLogin(reviewer));

    const needed = (task: TaskId): Job | null => {
      project();
      const state = hq.state();
      const box = state.boxes[task];
      if (box === undefined) return null;
      if (box.state === 'building') return { kind: 'author', box, round: 0 };
      if (!hasOpenChange(box)) return null;
      const change = state.changes[box.pr];
      if (change === undefined || change.state !== 'open') return null;
      const rounds = roundsOf(change);
      const fixRound = <K extends 'fix' | 'ci'>(kind: K) => {
        return rounds > roundLimit ? null : { kind, box, change, round: rounds };
      };
      if (redOn(change).length > 0) return fixRound('ci');
      if (box.state === 'test') return null;
      if (box.state === 'merge')
        return briefs.get(task)?.head === change.head.v ? null : { kind: 'brief', box, change };
      if (box.changesRequested) return fixRound('fix');
      if (box.reviewer !== null && !reviewed(state, change, box.reviewer))
        return { kind: 'review', box, change, reviewer: box.reviewer, round: rounds + 1 };
      return null;
    };
    const jobKey = (job: Job): string => `${job.box.id}|${job.kind}|${job.kind === 'author' ? 0 : job.change.head.v}`;

    const runtimeOf = (worker: string): AgentRuntime => {
      const runtime = options.workers[worker];
      if (runtime === undefined) throw new Error(`no runtime is set for worker ${worker}`);
      return runtime;
    };
    const ticketOf = (task: TaskId): Ticket => {
      const ticket = options.tickets[task];
      if (ticket === undefined) throw new InvalidEvent(`no work order for ${task}`);
      return ticket;
    };
    const spend = (task: TaskId, used: Usage | null) => usage.set(task, [...(usage.get(task) ?? []), used]);

    const askedBy = async (comments: readonly CommentFact[], reviews: readonly ReviewFact[], head: string) => {
      const reviewer = await reviewHost.login();
      const inline = comments
        .filter((c) => c.commitId === head && c.author.toLowerCase() === reviewer)
        .map((c) => ({ ...c, body: unquote(c.body) }));
      const carried = reviews
        .filter((r) => r.commitId === head && r.reviewer.toLowerCase() === reviewer)
        .map((r) => ({ r, text: r.body.replace(REVIEW_MARKS, '').replaceAll(DROPPED_MARK, '\n').trim() }))
        .filter(({ text }) => text !== '')
        .map(
          ({ r, text }): CommentFact => ({
            host: r.host,
            kind: 'review_comment',
            repo: r.repo,
            number: r.number,
            commentId: `${r.reviewId}-in-body`,
            reviewId: r.reviewId,
            author: r.reviewer,
            path: null,
            line: null,
            commitId: r.commitId,
            body: text,
            at: r.at,
          }),
        );
      return [...inline, ...carried];
    };

    const runAuthor = async (
      task: TaskId,
      worker: string,
      round: number,
      comments: readonly CommentFact[],
      failures?: readonly CheckFailure[],
    ) => {
      const result = await runtimeOf(worker).run({
        role: 'author',
        task,
        worker,
        ticket: ticketOf(task),
        round,
        comments,
        ...(failures === undefined ? {} : { failures }),
        signal: abort.signal,
      });
      if (result.role !== 'author') throw new Error('the author runtime returned a review');
      spend(task, result.usage);
      abort.signal.throwIfAborted();
      return host.pushFiles(repo, {
        branch: branchOf(task),
        base: options.base,
        files: result.files,
        message: plainLine(result.message),
      });
    };

    const openOn = async (task: TaskId): Promise<ChangeFact | null> => {
      const found = await host.findChange(repo, branchOf(task));
      if (found !== null && routeChange(found) !== task)
        throw new Error(
          `PR ${found.number} on ${found.branch} is labelled ${found.labels?.join(', ')}, not ${factoryLabel(factoryOf(task))}`,
        );
      return found;
    };

    const author = async (job: Extract<Job, { kind: 'author' }>) => {
      const task = job.box.id;
      const branch = branchOf(task);
      const existing = await openOn(task);
      if (existing !== null) return void (await poll(existing.number));
      const ticket = ticketOf(task);
      const head = await runAuthor(task, job.box.worker ?? options.author, 0, []);
      abort.signal.throwIfAborted();
      const opened =
        (await openOn(task)) ??
        (await host.openChange(repo, {
          branch,
          base: options.base,
          title: changeTitle(ticket),
          body: workOrder(ticket),
          label: factoryLabel(factoryOf(task)),
        }));
      await settle(opened.number, head);
    };

    const fix = async (job: FixJob<'fix'>) => {
      const task = job.box.id;
      const now = await poll(job.change.number);
      if (now.headSha !== job.change.head.v) return;
      const asked = await askedBy(
        await host.comments(repo, job.change.number),
        (await host.snapshot(repo, job.change.number)).reviews,
        job.change.head.v,
      );
      await push(job, await runAuthor(task, options.author, job.round, asked));
    };

    const push = async (job: FixJob<'fix' | 'ci'>, head: string) => {
      if (head === job.change.head.v) throw new Error('the fix round changed no file');
      await settle(job.change.number, head);
    };

    const fixChecks = async (job: FixJob<'ci'>) => {
      const now = await poll(job.change.number);
      if (now.headSha !== job.change.head.v || redOn(job.change).length === 0) return;
      const failures = await host.failures(repo, job.change.head.v);
      if (failures.length === 0) return;
      await push(job, await runAuthor(job.box.id, options.author, job.round, [], failures));
    };

    const reviewFact = (posted: ReviewFact, change: Change, worker: string, intended: Verdict): Event | null => {
      const shared = toLogin(posted.reviewer) === change.author.v;
      const verdict = shared ? (intended === 'changes' ? 'changes' : 'comment') : posted.verdict;
      if (verdict === null) return null;
      return {
        source: 'webhook',
        kind: 'review',
        repo: posted.repo,
        number: posted.number,
        reviewer: shared ? worker : posted.reviewer,
        verdict,
        headSha: posted.commitId,
        at: posted.at,
      };
    };

    const reviewOf = (reviews: readonly ReviewFact[], head: string, worker: string, self: string) =>
      reviews
        .filter((r) => r.commitId === head && r.reviewer.toLowerCase() === self)
        .map((r) => ({ r, mark: REVIEW_MARK.exec(r.body) }))
        .find(({ mark }) => mark?.[1] === worker);

    const postWithRetry = async (number: number, draft: ReviewDraft, worker: string) => {
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await reviewHost.postReview(repo, number, draft);
        } catch (error) {
          const busy =
            error instanceof HostError && (error.status === 429 || error.status === 403 || error.status >= 500);
          if (!busy || attempt >= REVIEW_POSTS) throw error;
          await sleep(attempt * (options.reviewRetryMs ?? 30_000), undefined, { signal: abort.signal });
          const created = reviewOf(
            (await host.snapshot(repo, number)).reviews,
            draft.commitId,
            worker,
            await reviewHost.login(),
          );
          if (created !== undefined) return created.r;
        }
      }
    };

    const review = async (job: Extract<Job, { kind: 'review' }>) => {
      const task = job.box.id;
      const head = job.change.head.v;
      const snapshot = await host.snapshot(repo, job.change.number);
      if (snapshot.change.headSha !== head) return void take(snapshot);
      const self = await reviewHost.login();
      const mine = reviewOf(snapshot.reviews, head, job.reviewer, self);
      if (mine !== undefined)
        return ingest(reviewFact(mine.r, job.change, job.reviewer, (mine.mark?.[2] ?? 'comment') as Verdict));
      const result = await runtimeOf(job.reviewer).run({
        role: 'reviewer',
        task,
        worker: job.reviewer,
        ticket: ticketOf(task),
        round: job.round,
        change: snapshot.change,
        files: await host.files(repo, job.change.number, head),
        tree: { entries: await host.tree(repo, head), read: (sha) => host.blob(repo, sha) },
        signal: abort.signal,
      });
      if (result.role !== 'reviewer') throw new Error('the reviewer runtime returned a change');
      spend(task, result.usage);
      abort.signal.throwIfAborted();
      const posted = await postWithRetry(
        job.change.number,
        reviewDraft(head, job.reviewer, result),
        job.reviewer,
      ).catch(async (error: unknown) => {
        const now = await host.snapshot(repo, job.change.number);
        if (now.change.headSha === head) throw error;
        take(now);
        return null;
      });
      if (posted === null) return;
      ingest(reviewFact(posted, job.change, job.reviewer, result.verdict));
    };

    const roundsFor = async (change: Change): Promise<ReviewRound[]> => {
      project();
      const comments = await host.comments(repo, change.number);
      const reviewer = await reviewHost.login();
      const list = votes.get(changeRef(change.repo, change.number)) ?? [];
      const heads = [...new Set(list.map((v) => v.head))];
      return list
        .filter((v, i) => list.findIndex((w) => w.reviewer === v.reviewer && w.head === v.head) === i)
        .filter((v) => options.workers[v.reviewer] !== undefined)
        .map((v) => ({
          round: heads.indexOf(v.head) + 1,
          reviewer: v.reviewer,
          runtime: runtimeOf(v.reviewer).id,
          verdict: v.verdict,
          headSha: v.head,
          asked: comments
            .filter((c) => c.commitId === v.head && c.line !== null && c.author.toLowerCase() === reviewer)
            .map((c) => `${c.path}:${c.line} ${unquote(c.body)}`),
        }));
    };

    const brief = async (job: Extract<Job, { kind: 'brief' }>) => {
      const task = job.box.id;
      const head = job.change.head.v;
      const snapshot = await host.snapshot(repo, job.change.number);
      if (snapshot.change.headSha !== head) return void take(snapshot);
      const [files, rounds] = await Promise.all([host.paths(repo, job.change.number), roundsFor(job.change)]);
      const text = renderBrief(
        mergeBrief({
          ticket: ticketOf(task),
          change: snapshot.change,
          files,
          checks: snapshot.checks,
          rounds,
          author: { runtime: runtimeOf(options.author).id },
          evidence: {},
          notes: {},
        }),
      );
      const marker = briefMarker(task, head);
      const posted =
        (await host.findComment(repo, job.change.number, marker)) ??
        (await host.postComment(repo, job.change.number, text));
      briefs.set(task, { head, url: posted.url, text });
      hq.changed();
    };

    const execute = (job: Job): Promise<void> => {
      if (job.kind === 'author') return author(job);
      if (job.kind === 'fix') return fix(job);
      if (job.kind === 'ci') return fixChecks(job);
      if (job.kind === 'review') return review(job);
      return brief(job);
    };

    const workerOf = (job: Job): string => (job.kind === 'review' ? job.reviewer : (job.box.worker ?? options.author));

    const work = async (task: TaskId) => {
      let last: string | null = null;
      for (;;) {
        again.delete(task);
        if (abort.signal.aborted) return;
        const job = needed(task);
        if (job === null) return;
        if (hq.paused(workerOf(job))) return;
        const key = jobKey(job);
        if ((failures.get(key)?.count ?? 0) >= maxFailures) return;
        if (key === last) return;
        last = key;
        try {
          await execute(job);
          failures.delete(key);
        } catch (error) {
          if (abort.signal.aborted) return;
          options.onJobFailed?.(task, error);
          const count = error instanceof AgentRefused ? maxFailures : (failures.get(key)?.count ?? 0) + 1;
          failures.set(key, { count, error: (error as Error).message });
          if (count >= maxFailures && job.kind === 'author' && job.box.worker !== null)
            ingest({ source: 'hook', kind: 'session_ended', task, worker: job.box.worker });
          hq.changed();
          if (!again.has(task)) return;
        }
      }
    };

    const poke = (task: TaskId) => {
      if (running.has(task)) {
        again.add(task);
        return;
      }
      const run = work(task).finally(() => {
        running.delete(task);
        if (again.has(task)) poke(task);
      });
      running.set(task, run);
    };
    const pokeAll = () => {
      for (const task of Object.keys(hq.state().boxes)) poke(task);
    };

    const watch = async () => {
      const state = hq.state();
      for (const box of Object.values(state.boxes)) {
        if (box.state === 'shipped' || box.state === 'cancelled' || box.state === 'belt' || box.state === 'building')
          continue;
        const change = state.changes[box.pr];
        if (change === undefined || change.state !== 'open') continue;
        try {
          await poll(change.number);
        } catch {}
      }
      pokeAll();
    };

    const kick: Executor = async (entry) => {
      const command = entry.command;
      if ('task' in command) poke(command.task);
    };
    const done: Executor = async () => {};

    const actions = (): ActionItem[] => {
      project();
      const state = hq.state();
      const items: ActionItem[] = [];
      for (const box of Object.values(state.boxes)) {
        if (hasOpenChange(box)) {
          const change = state.changes[box.pr];
          if (change?.state === 'open' && redOn(change).length > 0) {
            if (roundsOf(change) > roundLimit)
              items.push({
                kind: 'checks_failed',
                task: box.id,
                url: `${repo}#${change.number}`,
                fixRounds: roundsOf(change) - 1,
                checks: redOn(change),
              });
            continue;
          }
        }
        if (box.state === 'merge') {
          const written = briefs.get(box.id);
          const change = state.changes[box.pr];
          if (written !== undefined && change?.head.v === written.head)
            items.push({
              kind: 'ready_to_merge',
              task: box.id,
              url: written.url,
              brief: written.text.split('\n').slice(0, 12).join('\n'),
            });
        }
        if (box.state === 'qc' && box.changesRequested) {
          const change = state.changes[box.pr];
          if (change !== undefined && roundsOf(change) > roundLimit)
            items.push({
              kind: 'round_limit',
              task: box.id,
              url: `${repo}#${change.number}`,
              fixRounds: roundsOf(change) - 1,
            });
        }
      }
      for (const denial of denials.list(Date.now()))
        if (!allowed.has(denial.site) && !dismissed.has(denial.site)) items.push({ kind: 'website', ...denial });
      for (const entry of hq.outbox())
        if (entry.command.kind === 'alert_human')
          items.push({ kind: 'alert', reason: entry.command.reason, subject: entry.command.subject });
      for (const [key, failure] of failures) {
        const [task = '', job = ''] = key.split('|');
        const now = needed(task);
        if (failure.count >= maxFailures && now !== null && jobKey(now) === key)
          items.push({ kind: 'job_failed', task, job, error: failure.error });
      }
      return items;
    };

    const view = (): ModeView => {
      project();
      const state = hq.state();
      const rounds: Record<TaskId, number> = {};
      const failing: Record<TaskId, readonly string[]> = {};
      for (const box of Object.values(state.boxes)) {
        const change = 'pr' in box ? state.changes[box.pr] : undefined;
        if (change === undefined) continue;
        rounds[box.id] = roundsOf(change);
        if (redOn(change).length > 0) failing[box.id] = redOn(change);
      }
      const runtimes = new Set<RuntimeId>([runtimeOf(options.author).id, runtimeOf(options.reviewer).id]);
      return {
        rounds,
        usage: Object.fromEntries(usage),
        red: failing,
        jobs: [...running.keys()],
        reviewGap:
          runtimes.size === 1 ? `author and reviewer both run on ${[...runtimes][0]}; Codex is deferred (G0)` : null,
      };
    };

    const route = (method: string, path: string, body: () => Promise<unknown>): Promise<unknown> | undefined => {
      if (method === 'POST' && path === '/api/tickets')
        return body().then((raw) => {
          const id = objectOf(raw).id;
          if (typeof id !== 'string') throw new InvalidEvent('id must be a task id of the form <factory>/<task>');
          ticketOf(id);
          for (const worker of [options.author, options.reviewer])
            ingest({ source: 'human', kind: 'add_worker', worker });
          ingest({ source: 'human', kind: 'order', task: id, shipment: null });
          ingest({ source: 'human', kind: 'hire', task: id, worker: options.author });
          return { task: id, branch: branchOf(id) };
        });
      if (method === 'POST' && path === '/api/actions/allow')
        return body().then(async (raw) => {
          const { host: rawHost, port } = objectOf(raw);
          const site = typeof rawHost === 'string' ? siteOf(rawHost, port)?.site : undefined;
          if (site === undefined || denials.get(site, Date.now())?.allow !== true)
            throw new InvalidEvent(`no blocked website ${JSON.stringify(rawHost)} is waiting`);
          await options.egress?.allow(site);
          allowed.add(site);
          hq.changed();
          return { allowed: site };
        });
      if (method === 'POST' && path === '/api/actions/dismiss')
        return body().then((raw) => {
          const { site } = objectOf(raw);
          if (typeof site !== 'string' || denials.get(site, Date.now()) === undefined)
            throw new InvalidEvent(`no blocked website ${JSON.stringify(site)} is waiting`);
          dismissed.add(site);
          hq.changed();
          return { dismissed: site };
        });
      return undefined;
    };

    return {
      executors: {
        start_cage: kick,
        request_review: kick,
        send_review_to_author: kick,
        notify_ready: kick,
        close_task: kick,
        release_cage: done,
        dispatch_truck: done,
        alert_human: done,
      },
      actions,
      view,
      route,
      noteDenial: (denial) => {
        const valid = siteOf(denial.host, denial.port);
        const host = denial.host.slice(0, 253);
        const key = valid ?? { site: JSON.stringify(`${host}:${denial.port}`), host, port: denial.port };
        const allow = valid !== null && denial.reason === NOT_ALLOWLISTED;
        dismissed.delete(key.site);
        denials.note({ ...key, agent: denial.agent, allow }, Date.now());
      },
      wake: pokeAll,
      start: () => {
        pokeAll();
        timer = setInterval(() => void watch(), options.pollMs ?? 35_000);
        timer.unref();
      },
      close: async () => {
        if (timer !== null) clearInterval(timer);
        abort.abort();
        await Promise.allSettled([...running.values()]);
      },
    };
  };
};
