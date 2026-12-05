import { describe, expect, test } from 'vitest';
import { AgentFailed, type AgentRuntime } from '../../../server/agents/runtime.ts';
import { applySeed, CASES, CONTROLS, FIXES, ProbeRefused, REVIEWER, SEEDS } from '../cases.ts';
import type { Head } from '../heads.ts';
import { readStream, review, reviewerJob, Stop } from '../review.ts';
import { type Call, type Row, score } from '../score.ts';
import { invalid } from '../verify.ts';

const head: Head = { source: '', dir: '', headSha: 'a'.repeat(40), files: [], tree: { entries: [], read: never } };
function never(): never {
  throw new Error('not read');
}
const ticket = { id: 'bench/t-1-r1', kind: 'defect', title: 't', body: 'b', url: null, risk: null } as const;
const signal = new AbortController().signal;
const [first] = CASES;
if (first === undefined) throw new Error('no case');

const jobFor = (reviewer: string, author = first.author) =>
  reviewerJob({ ...first, author }, reviewer, head, ticket, signal);

describe('the author never reviews its own change', () => {
  test.each([
    ['nova', 'nova'],
    ['nova', ' Nova '],
    ['Vega', 'vega'],
    ['', 'vega'],
    ['nova', ''],
  ])('refuses author %j with reviewer %j', (author, reviewer) => {
    expect(() => jobFor(reviewer, author)).toThrow(ProbeRefused);
  });

  test('every case is reviewed by a worker that did not write it', () => {
    for (const probe of CASES) {
      const job = reviewerJob(probe, REVIEWER, head, ticket, signal);
      expect(job.role).toBe('reviewer');
      if (job.role === 'reviewer') expect(job.change.author).not.toBe(job.worker);
    }
  });
});

describe('the set', () => {
  test('six seeded cases and four clean controls', () => {
    expect(CASES.filter((c) => c.kind === 'seeded').map((c) => c.task)).toEqual(Object.keys(FIXES));
    expect(CASES.filter((c) => c.kind === 'clean').map((c) => c.task)).toEqual(CONTROLS);
    expect(CONTROLS).toHaveLength(4);
  });

  test('a seed is planted exactly once or not at all', () => {
    const seed = SEEDS['ufo-241'];
    expect(applySeed(`a ${seed.find} b`, seed)).toBe(`a ${seed.replace} b`);
    expect(() => applySeed('nothing here', seed)).toThrow(ProbeRefused);
    expect(() => applySeed(`${seed.find}${seed.find}`, seed)).toThrow(ProbeRefused);
  });

  test('a head is a fair input only with green tests and the witness where the kind puts it', () => {
    const seeded = { ...first, kind: 'seeded' } as const;
    const clean = { ...first, kind: 'clean' } as const;
    const checked = { case: first.id, suite: 'green', witness: 'broken', hidden: 'green' } as const;
    expect(invalid(seeded, checked)).toBeNull();
    expect(invalid(seeded, { ...checked, suite: 'red' })).toMatch(/CI/);
    expect(invalid(seeded, { ...checked, witness: 'holds' })).toMatch(/must be broken/);
    expect(invalid(clean, { ...checked, witness: 'holds' })).toBeNull();
    expect(invalid(clean, checked)).toMatch(/must be holds/);
  });
});

const rowOf = (
  id: string,
  verdict: Row['verdict'],
  body = 'the anchor is lost',
  status: Row['status'] = 'reviewed',
) => {
  const probe = CASES.find((c) => c.id === id);
  if (probe === undefined) throw new Error(id);
  return {
    case: id,
    kind: probe.kind,
    arm: 'shipped',
    author: probe.author,
    reviewer: REVIEWER,
    status,
    verdict,
    body,
    comments: [{ path: null, line: null, body: 'second finding' }],
    usage: { inputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheCreationTokens: 4, webRequests: 0 },
    model: null,
    tools: {},
    reads: [],
    promptSha: null,
    headSha: head.headSha,
    harness: 'h',
    wallMs: 1,
    at: '',
  } satisfies Row;
};
const seededIds = CASES.filter((c) => c.kind === 'seeded').map((c) => c.id);
const rows = (verdicts: Record<string, Row['verdict']> = {}) =>
  CASES.map((c) => rowOf(c.id, verdicts[c.id] ?? 'approve'));
const call = (id: string, names: boolean, quote = 'anchor is lost'): Call => ({
  case: id,
  arm: 'shipped',
  names,
  quote: names ? quote : '',
  why: 'w',
});
const calls = (named: readonly string[]) => seededIds.map((id) => call(id, named.includes(id)));
const changes = (ids: readonly string[]) => Object.fromEntries(ids.map((id) => [id, 'changes' as const]));

describe('score', () => {
  test('a catch needs a changes verdict and a finding that names the defect', () => {
    const [a = '', b = '', c = ''] = seededIds;
    const got = score('shipped', rows({ ...changes([a, b]), [c]: 'comment' }), calls([a, c]));
    expect(got).toMatchObject({ caught: 1, seededChanges: 2, namedNotBlocked: 1, seeded: 6 });
  });

  test('changes on a clean control is a false alarm', () => {
    const got = score('shipped', rows(changes(['ufo-214:clean', 'ufo-283:clean'])), calls([]));
    expect(got).toMatchObject({ falseAlarms: 2, clean: 4, caught: 0, tokens: 100 });
  });

  test.each([
    [2, true],
    [3, false],
  ])('%i of 6 caught is under half: %s', (n, under) => {
    const named = seededIds.slice(0, n);
    expect(score('shipped', rows(changes(named)), calls(named)).underHalf).toBe(under);
  });

  test('a review with no verdict is neither a catch nor a false alarm', () => {
    const all = CASES.map((c) => rowOf(c.id, null, 'no block', 'no_verdict'));
    expect(score('shipped', all, [])).toMatchObject({ caught: 0, falseAlarms: 0, noVerdict: CASES.map((c) => c.id) });
  });

  test('refuses a missing row, a doubled row, a missing reading and a quote the review does not hold', () => {
    const [a = ''] = seededIds;
    expect(() => score('shipped', rows().slice(1), calls([]))).toThrow(/0 rows/);
    expect(() => score('shipped', [...rows(), rowOf(a, 'approve')], calls([]))).toThrow(/2 rows/);
    expect(() => score('shipped', rows(), calls([]).slice(1))).toThrow(/0 readings/);
    const wrong = [call(a, true, 'words that are not there'), ...calls([]).slice(1)];
    expect(() => score('shipped', rows(changes([a])), wrong)).toThrow(/quote/);
    const empty = [call(a, true, ' '), ...calls([]).slice(1)];
    expect(() => score('shipped', rows(changes([a])), empty)).toThrow(/quote/);
  });

  test('rows of the other arm do not count', () => {
    const other = rows().map((r) => ({ ...r, arm: 'fixed' as const }));
    expect(() => score('shipped', other, calls([]))).toThrow(/0 rows/);
  });
});

const failing = (error: Error): AgentRuntime => ({ id: 'claude-code', run: () => Promise.reject(error) });

describe('a failed review', () => {
  test.each([
    'the reviewer gave no json block with a verdict of approve, changes or comment. Reviewer text: hi',
    'the reviewer text holds a changes verdict that could not be read as json, so it is not treated as approve.',
  ])('is recorded when the reviewer answered without a verdict', async (message) => {
    await expect(review(failing(new AgentFailed(message)), jobFor(REVIEWER))).resolves.toMatchObject({
      status: 'no_verdict',
      verdict: null,
    });
  });

  test.each([
    new AgentFailed('claude ended with success: API Error: 401 authentication_error'),
    new AgentFailed('claude ended with success: You have hit your usage limit'),
    new AgentFailed('claude printed no result line'),
    new Error('no container engine'),
  ])('stops the probe on anything else: %s', async (error) => {
    await expect(review(failing(error), jobFor(REVIEWER))).rejects.toThrow(Stop);
  });

  test('a rejected rate limit stays seen when a later event allows', () => {
    const event = (status: string) => JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status } });
    expect(readStream([event('rejected'), event('allowed')].join('\n')).rateLimit).toBe('rejected');
    expect(readStream(event('allowed')).rateLimit).toBe('allowed');
  });
});
