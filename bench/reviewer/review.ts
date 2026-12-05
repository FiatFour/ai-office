import { createHash } from 'node:crypto';
import type { CageShell } from '../../server/agents/claude-code.ts';
import { AgentFailed, type AgentJob, type AgentRuntime, type Ticket, type Usage } from '../../server/agents/runtime.ts';
import { assertIndependent, type ProbeCase } from './cases.ts';
import type { Head } from './heads.ts';
import type { Row } from './score.ts';

export const reviewerJob = (
  probe: ProbeCase,
  reviewer: string,
  head: Head,
  ticket: Ticket,
  signal: AbortSignal,
): AgentJob => {
  assertIndependent(probe.author, reviewer);
  return {
    role: 'reviewer',
    task: ticket.id,
    worker: reviewer,
    ticket,
    round: 1,
    signal,
    change: {
      kind: 'change',
      host: 'github',
      repo: 'probe/local',
      headRepo: 'probe/local',
      number: 1,
      branch: `aw/${ticket.id}`,
      author: probe.author,
      state: 'open',
      headSha: head.headSha,
      url: '',
      at: 0,
    },
    files: head.files,
    tree: head.tree,
  };
};

export interface Seen {
  model: string | null;
  promptSha: string | null;
  tools: Record<string, number>;
  reads: string[];
  rateLimit: string | null;
  raw: string;
}

interface Line {
  readonly type?: string;
  readonly subtype?: string;
  readonly model?: string;
  readonly rate_limit_info?: { readonly status?: string };
  readonly message?: { readonly content?: unknown };
}

export const readStream = (raw: string): Pick<Seen, 'model' | 'tools' | 'reads' | 'rateLimit'> => {
  const seen = {
    model: null as string | null,
    tools: {} as Record<string, number>,
    reads: [] as string[],
    rateLimit: null as string | null,
  };
  for (const text of raw.split('\n')) {
    let line: Line;
    try {
      line = JSON.parse(text) as Line;
    } catch {
      continue;
    }
    if (line.type === 'system' && line.subtype === 'init') seen.model = line.model ?? null;
    if (line.type === 'rate_limit_event' && seen.rateLimit !== 'rejected')
      seen.rateLimit = line.rate_limit_info?.status ?? null;
    if (!Array.isArray(line.message?.content)) continue;
    for (const block of line.message.content as { type?: string; name?: string; input?: { file_path?: string } }[]) {
      if (block.type !== 'tool_use' || block.name === undefined) continue;
      seen.tools[block.name] = (seen.tools[block.name] ?? 0) + 1;
      if (block.name === 'Read' && block.input?.file_path !== undefined) seen.reads.push(block.input.file_path);
    }
  }
  return seen;
};

/** Keeps what the reviewer was sent and what it printed, which the runtime does not return. */
export const recording = (inner: CageShell): { shell: CageShell; seen: () => Seen } => {
  let raw = '';
  let promptSha: string | null = null;
  return {
    shell: {
      renew: () => inner.renew(),
      async exec(argv, options) {
        const ran = await inner.exec(argv, options);
        if (argv.includes('-p') && argv.includes('stream-json')) {
          raw = ran.out;
          promptSha = createHash('sha256')
            .update(options?.input ?? '')
            .digest('hex');
        }
        return ran;
      },
    },
    seen: () => ({ ...readStream(raw), promptSha, raw }),
  };
};

/** The reviewer answered but gave no readable verdict. In production that job fails; it is not an infrastructure fault. */
const NO_VERDICT = /^(the reviewer gave no json block|the reviewer text holds a changes verdict)/;

/** Anything else stops the whole probe: a 401, a quota or rate limit, a broken cage. Nothing is retried. */
export class Stop extends Error {}

export interface Outcome {
  readonly status: Row['status'];
  readonly verdict: Row['verdict'];
  readonly body: string;
  readonly comments: Row['comments'];
  readonly usage: Usage | null;
}

export const review = async (runtime: AgentRuntime, job: AgentJob): Promise<Outcome> => {
  try {
    const result = await runtime.run(job);
    if (result.role !== 'reviewer') throw new Stop('the reviewer runtime returned a change');
    const { verdict, body, comments, usage } = result;
    return { status: 'reviewed', verdict, body, comments, usage };
  } catch (error) {
    if (error instanceof AgentFailed && NO_VERDICT.test(error.message))
      return { status: 'no_verdict', verdict: null, body: error.message, comments: [], usage: null };
    throw new Stop(error instanceof Error ? error.message : String(error), { cause: error });
  }
};
