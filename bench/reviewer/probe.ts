import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { cageShells } from '../../server/agents/cage-shell.ts';
import { claudeCode, parseStream } from '../../server/agents/claude-code.ts';
import type { Usage } from '../../server/agents/runtime.ts';
import { imageFor } from '../../server/config.ts';
import { type Engine, pickEngine } from '../../server/sandbox/engine.ts';
import { ticketOf } from '../arms-live.ts';
import { BenchCage } from '../cage.ts';
import type { TaskA } from '../model.ts';
import { LOGIN_WORKER, loadTasks } from '../run.ts';
import { dockerRunner } from '../runner.ts';
import { holdLock, onStop } from '../setb/lock.ts';
import { type Prepared, prepareTask } from '../workspace.ts';
import { CASES, CHECKED_HEADS, FIXES, ProbeRefused, REVIEWER, type TaskId } from './cases.ts';
import { buildHead } from './heads.ts';
import { recording, review, reviewerJob, Stop } from './review.ts';
import { ARMS, type Arm, type Call, type Row, score, tokensIn } from './score.ts';
import { invalid, verifyCases } from './verify.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const RESULTS = join(HERE, 'results');
const rowsFile = (arm: Arm): string => join(RESULTS, `${arm}.jsonl`);

const readRows = (arm: Arm): Row[] =>
  existsSync(rowsFile(arm))
    ? readFileSync(rowsFile(arm), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Row)
    : [];

const prepareAll = async (cache: string): Promise<Map<TaskId, { task: TaskA; prepared: Prepared }>> => {
  const all = loadTasks(join(ROOT, 'bench', 'tasks'));
  const out = new Map<TaskId, { task: TaskA; prepared: Prepared }>();
  for (const id of Object.keys(FIXES) as TaskId[]) {
    const task = all.find((t) => t.id === id);
    if (task === undefined || task.set !== 'A') throw new ProbeRefused(`no Set A task ${id}`);
    const prepared = await prepareTask(task, {
      cache,
      repoUrl: (repo) => `https://github.com/${repo}.git`,
      runner: dockerRunner(),
    });
    out.set(id, { task, prepared });
  }
  return out;
};

const git = (...args: string[]): string => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' }).trim();

/** A live row names the commit that produced it, so the seeds, the rule and the prompt must be committed first. */
const committedHarness = (): string => {
  const dirty = git('status', '--porcelain', '--', 'server', 'packages', 'bench', ':!bench/reviewer/results');
  if (dirty !== '') throw new ProbeRefused(`commit before a live run, these are not committed:\n${dirty}`);
  return git('rev-parse', 'HEAD');
};

const mountedElsewhere = async (engine: Engine, home: string): Promise<string[]> => {
  const ids = (await engine.ok(['ps', '-q'])).split('\n').filter(Boolean);
  if (ids.length === 0) return [];
  const mounts = await engine.ok(['inspect', '-f', '{{.Name}}{{range .Mounts}} {{.Source}}{{end}}', ...ids]);
  return mounts
    .split('\n')
    .filter((line) => line.split(' ').some((source) => source.startsWith(`${home}${sep}`)))
    .map((line) => line.split(' ')[0] ?? line);
};

interface Live {
  readonly arm: Arm;
  readonly home: string;
  readonly cache: string;
  readonly maxTokens: number;
  readonly only: readonly string[] | null;
}

const live = async ({ arm, home, cache, maxTokens, only }: Live): Promise<void> => {
  if (process.env.AW_BENCH_LOGIN_CONFIRMED !== '1')
    throw new ProbeRefused('not run, needs operator login confirmation');
  const harness = committedHarness();
  const engine = await pickEngine(undefined, process.env);
  if (engine === null) throw new ProbeRefused('no container engine is available for the cage');
  holdLock(`${home}.lock`, `reviewer probe ${arm}`);
  const using = await mountedElsewhere(engine, home);
  if (using.length > 0) throw new ProbeRefused(`${using.join(', ')} already mounts ${home}; one live arm at a time`);
  const stopFile = join(RESULTS, 'STOP');
  if (existsSync(stopFile)) throw new ProbeRefused(`${stopFile} exists: ${readFileSync(stopFile, 'utf8').trim()}`);
  const tasks = await prepareAll(cache);
  mkdirSync(join(cache, 'raw', arm), { recursive: true });
  mkdirSync(RESULTS, { recursive: true });
  const driver = new BenchCage({
    engine,
    home,
    hq: randomBytes(3).toString('hex'),
    image: imageFor(process.env),
    project: 'agent-works-bench',
    installed: null,
    homeWorker: () => LOGIN_WORKER,
  });
  const abort = new AbortController();
  onStop(async () => {
    abort.abort();
    await driver.removeAll();
  });
  try {
    for (const probe of CASES) {
      if (only !== null && !only.includes(probe.id)) continue;
      if (readRows(arm).some((r) => r.case === probe.id)) continue;
      const spent = ARMS.flatMap(readRows).reduce((n, r) => n + tokensIn(r.usage), 0);
      if (spent >= maxTokens) throw new ProbeRefused(`${spent} tokens spent, at or over --max-tokens ${maxTokens}`);
      const found = tasks.get(probe.task);
      if (found === undefined) throw new ProbeRefused(`${probe.task} is not prepared`);
      const head = buildHead(found.prepared.source, join(cache, 'heads'), probe);
      const ticket = ticketOf(found.task, 1);
      const recorded = recording(cageShells(async () => driver, head.source)(REVIEWER, ticket.id));
      const started = performance.now();
      const at = new Date().toISOString();
      try {
        const job = reviewerJob(probe, REVIEWER, head, ticket, abort.signal);
        const outcome = await review(claudeCode({ shell: () => recorded.shell }), job);
        const { raw, rateLimit, ...seen } = recorded.seen();
        writeFileSync(join(cache, 'raw', arm, `${probe.id.replace(':', '-')}.jsonl`), raw);
        const usage: Usage | null = outcome.usage ?? parseStream(raw).usage;
        const row: Row = {
          case: probe.id,
          kind: probe.kind,
          arm,
          author: probe.author,
          reviewer: REVIEWER,
          ...outcome,
          usage,
          ...seen,
          headSha: head.headSha,
          harness,
          wallMs: Math.round(performance.now() - started),
          at,
        };
        appendFileSync(rowsFile(arm), `${JSON.stringify(row)}\n`);
        console.log(`${arm} ${probe.id}: ${row.status} ${row.verdict ?? ''} ${tokensIn(usage)} tokens`);
        if (rateLimit === 'rejected') throw new Stop('the stream reported a rejected rate limit');
      } catch (error) {
        if (error instanceof Stop) {
          writeFileSync(join(cache, 'raw', arm, `${probe.id.replace(':', '-')}.stopped.jsonl`), recorded.seen().raw);
          writeFileSync(stopFile, `${at} ${arm} ${probe.id}: ${error.message.slice(0, 600)}\n`);
        }
        throw error;
      } finally {
        await driver.removeAll();
      }
    }
  } finally {
    await driver.removeAll();
  }
};

const main = async (argv: string[]): Promise<number> => {
  const [command = '', ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    options: {
      cache: { type: 'string', default: join(process.env.HOME ?? '.', '.cache', 'aw-p3-3') },
      arm: { type: 'string' },
      home: { type: 'string' },
      only: { type: 'string' },
      'max-tokens': { type: 'string', default: '2500000' },
    },
  });
  const cache = resolve(values.cache);
  const arm = ARMS.find((a) => a === values.arm);
  if (command === 'verify') {
    const checked = await verifyCases(await prepareAll(cache), join(cache, 'heads'), dockerRunner(), console.log);
    mkdirSync(RESULTS, { recursive: true });
    writeFileSync(join(RESULTS, 'verify.json'), `${JSON.stringify(checked, null, 2)}\n`);
    const problems = CHECKED_HEADS.flatMap((probe, i) => {
      const found = checked[i];
      const why = found === undefined ? `${probe.id}: not checked` : invalid(probe, found);
      return why === null ? [] : [why];
    });
    for (const why of problems) console.error(why);
    return problems.length === 0 ? 0 : 1;
  }
  if (arm === undefined) throw new ProbeRefused(`--arm must be one of ${ARMS.join(', ')}`);
  if (command === 'run') {
    if (values.home === undefined)
      throw new ProbeRefused('a live run needs --home <dir>, the home that holds the login');
    const maxTokens = Number(values['max-tokens']);
    if (!Number.isSafeInteger(maxTokens) || maxTokens < 1)
      throw new ProbeRefused('--max-tokens must be a whole number');
    await live({
      arm,
      home: resolve(values.home),
      cache,
      maxTokens,
      only: values.only === undefined ? null : values.only.split(','),
    });
    return 0;
  }
  if (command === 'score') {
    const calls = JSON.parse(readFileSync(join(RESULTS, 'calls.json'), 'utf8')) as Call[];
    console.log(JSON.stringify(score(arm, readRows(arm), calls), null, 2));
    return 0;
  }
  console.error('usage: node bench/reviewer/probe.ts verify | run --arm <arm> --home <dir> | score --arm <arm>');
  return 2;
};

process.exitCode = await main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  return 1;
});
