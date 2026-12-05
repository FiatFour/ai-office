import type { Verdict } from '@agent-works/core';
import type { Usage } from '../../server/agents/runtime.ts';
import type { LineComment } from '../../server/githost/host.ts';
import { CASES, type Kind, type ProbeCase, ProbeRefused } from './cases.ts';

export const ARMS = ['shipped', 'fixed'] as const;
export type Arm = (typeof ARMS)[number];

export interface Row {
  readonly case: string;
  readonly kind: Kind;
  readonly arm: Arm;
  readonly author: string;
  readonly reviewer: string;
  readonly status: 'reviewed' | 'no_verdict';
  readonly verdict: Verdict | null;
  readonly body: string;
  readonly comments: readonly LineComment[];
  readonly usage: Usage | null;
  readonly model: string | null;
  readonly tools: Record<string, number>;
  readonly reads: readonly string[];
  readonly promptSha: string | null;
  readonly headSha: string;
  readonly harness: string;
  readonly wallMs: number;
  readonly at: string;
}

/** A person's reading of one seeded review: does a finding name the planted defect, and where does it say so. */
export interface Call {
  readonly case: string;
  readonly arm: Arm;
  readonly names: boolean;
  /** Copied from the review text. Required when `names` is true. */
  readonly quote: string;
  readonly why: string;
}

export const textOfRow = (row: Row): string => [row.body, ...row.comments.map((c) => c.body)].join('\n');

export interface Score {
  readonly arm: Arm;
  readonly seeded: number;
  readonly caught: number;
  /** Seeded cases where the verdict was `changes`, whatever the reason. */
  readonly seededChanges: number;
  /** Seeded cases where a finding named the defect but the verdict let the change through. */
  readonly namedNotBlocked: number;
  readonly clean: number;
  readonly falseAlarms: number;
  readonly noVerdict: readonly string[];
  readonly underHalf: boolean;
  readonly tokens: number;
}

export const tokensIn = (usage: Usage | null): number =>
  usage === null ? 0 : usage.inputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheCreationTokens;

export const score = (
  arm: Arm,
  rows: readonly Row[],
  calls: readonly Call[],
  cases: readonly ProbeCase[] = CASES,
): Score => {
  const mine = rows.filter((r) => r.arm === arm);
  let caught = 0;
  let seededChanges = 0;
  let namedNotBlocked = 0;
  let falseAlarms = 0;
  const noVerdict: string[] = [];
  for (const probe of cases) {
    const found = mine.filter((r) => r.case === probe.id);
    const row = found[0];
    if (found.length !== 1 || row === undefined)
      throw new ProbeRefused(`${arm}: ${probe.id} has ${found.length} rows, it needs exactly 1`);
    if (row.status === 'no_verdict') {
      noVerdict.push(probe.id);
      continue;
    }
    if (probe.kind === 'clean') {
      if (row.verdict === 'changes') falseAlarms += 1;
      continue;
    }
    if (row.verdict === 'changes') seededChanges += 1;
    const read = calls.filter((c) => c.arm === arm && c.case === probe.id);
    const call = read[0];
    if (read.length !== 1 || call === undefined)
      throw new ProbeRefused(`${arm}: ${probe.id} has ${read.length} readings, it needs exactly 1`);
    if (!call.names) continue;
    if (call.quote.trim() === '' || !textOfRow(row).includes(call.quote))
      throw new ProbeRefused(`${arm}: ${probe.id}: the quote is not in the review`);
    if (row.verdict === 'changes') caught += 1;
    else namedNotBlocked += 1;
  }
  const seeded = cases.filter((c) => c.kind === 'seeded').length;
  return {
    arm,
    seeded,
    caught,
    seededChanges,
    namedNotBlocked,
    clean: cases.length - seeded,
    falseAlarms,
    noVerdict,
    underHalf: caught * 2 < seeded,
    tokens: mine.reduce((n, r) => n + tokensIn(r.usage), 0),
  };
};
