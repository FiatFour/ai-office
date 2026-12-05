import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyEdit } from '../../scripts/mutate.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TEST = 'bench/reviewer/test/reviewer.test.ts';
const C = 'bench/reviewer/cases.ts';
const R = 'bench/reviewer/review.ts';
const S = 'bench/reviewer/score.ts';
const V = 'bench/reviewer/verify.ts';

/** @type {Array<[name: string, file: string, find: string, replace: string]>} */
const MUTANTS = [
  ['author-reviews-itself', R, '  assertIndependent(probe.author, reviewer);\n', ''],
  ['same-name-allowed', C, 'if (name(author) === name(reviewer))', 'if (false)'],
  ['name-case-matters', C, 'worker.trim().toLowerCase()', 'worker.trim()'],
  ['unnamed-worker-allowed', C, "if (name(author) === '' || name(reviewer) === '')", 'if (false)'],
  ['seed-matches-many', C, 'if (parts.length !== 2)', 'if (parts.length < 2)'],
  ['red-suite-allowed', V, "if (checked.suite !== 'green')", 'if (false)'],
  ['witness-unchecked', V, 'return checked.witness === wanted ? null', 'return true ? null'],
  ['verdict-not-needed', S, "if (row.verdict === 'changes') caught += 1;", 'if (true) caught += 1;'],
  ['naming-not-needed', S, 'if (!call.names) continue;', ''],
  ['quote-unchecked', S, '!textOfRow(row).includes(call.quote)', 'false'],
  ['empty-quote-allowed', S, "call.quote.trim() === '' || ", ''],
  ['alarm-uncounted', S, "if (row.verdict === 'changes') falseAlarms += 1;", ''],
  ['half-is-under', S, 'underHalf: caught * 2 < seeded', 'underHalf: caught * 2 <= seeded'],
  ['doubled-row-allowed', S, 'found.length !== 1 || ', ''],
  ['arms-mixed', S, 'const mine = rows.filter((r) => r.arm === arm);', 'const mine = rows;'],
  [
    'every-error-recorded',
    R,
    'error instanceof AgentFailed && NO_VERDICT.test(error.message)',
    'error instanceof Error',
  ],
  ['rate-limit-forgotten', R, " && seen.rateLimit !== 'rejected'", ''],
];

const originals = new Map();
const restore = () => {
  for (const [path, text] of originals) writeFileSync(path, text);
  originals.clear();
};
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(signal, () => {
    restore();
    process.exit(130);
  });

const dirty = spawnSync('git', ['status', '--porcelain', '--', 'bench/reviewer'], { cwd: ROOT, encoding: 'utf8' });
if (dirty.status !== 0 || dirty.stdout !== '') throw new Error(`commit bench/reviewer first:\n${dirty.stdout}`);

let caught = 0;
for (const [name, file, find, replace] of MUTANTS) {
  const path = `${ROOT}/${file}`;
  try {
    const text = readFileSync(path, 'utf8');
    originals.set(path, text);
    writeFileSync(path, applyEdit(file, text, find, replace));
    const ran = spawnSync('pnpm', ['vitest', 'run', TEST], { cwd: ROOT, encoding: 'utf8', timeout: 120_000 });
    const ok = ran.status !== null && ran.status !== 0;
    if (ok) caught += 1;
    console.log(`${ok ? 'OK ' : 'BAD'} ${name}`);
  } catch (error) {
    console.log(`ERR ${name}: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    restore();
  }
}
console.log(`caught ${caught}/${MUTANTS.length}`);
process.exit(caught === MUTANTS.length ? 0 : 1);
