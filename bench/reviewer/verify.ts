import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { TaskA } from '../model.ts';
import type { Runner } from '../runner.ts';
import type { Prepared } from '../workspace.ts';
import { CHECKED_HEADS, FIXES, type ProbeCase, ProbeRefused, SEEDS, type Seed } from './cases.ts';
import { buildHead } from './heads.ts';

const TIMEOUT_MS = 600_000;
const VITEST = 'node_modules/.bin/vitest';

export const witnessTest = (seed: Seed): string => {
  return `import { expect, test } from "vitest";
import { ${seed.witness.names} } from "../${seed.file.replace(/\.ts$/, '')}";

test("witness", () => {
  expect(${seed.witness.actual}).toStrictEqual(${JSON.stringify(seed.witness.expected)});
});
`;
};

export interface Checked {
  readonly case: string;
  /** The tests the PR head holds, which is what its CI would run. */
  readonly suite: 'green' | 'red';
  readonly witness: 'holds' | 'broken';
  /** The upstream fix's hidden tests, for information only. */
  readonly hidden: 'green' | 'red';
}

/** A seeded head is a fair review input only if CI stays green and the defect is real. A clean head must hold. */
export const invalid = (probe: ProbeCase, checked: Checked): string | null => {
  if (checked.suite !== 'green') return `${probe.id}: the head's own tests are red, so CI would stop it before review`;
  const wanted = probe.kind === 'seeded' ? 'broken' : 'holds';
  return checked.witness === wanted ? null : `${probe.id}: the witness is ${checked.witness}, it must be ${wanted}`;
};

export const verifyCases = async (
  tasks: ReadonlyMap<string, { task: TaskA; prepared: Prepared }>,
  root: string,
  runner: Runner,
  log: (line: string) => void,
): Promise<Checked[]> => {
  const out: Checked[] = [];
  for (const probe of CHECKED_HEADS) {
    const found = tasks.get(probe.task);
    if (found === undefined) throw new ProbeRefused(`${probe.task} is not prepared`);
    const { task, prepared } = found;
    const head = buildHead(prepared.source, root, probe);
    const work = join(dirname(head.dir), 'tests');
    rmSync(work, { recursive: true, force: true });
    cpSync(head.dir, work, { recursive: true });
    cpSync(join(prepared.installed, 'node_modules'), join(work, 'node_modules'), {
      recursive: true,
      verbatimSymlinks: true,
    });
    const passes = async (specs: readonly string[]): Promise<boolean> => {
      const ran = await runner.run({
        argv: [VITEST, 'run', ...specs],
        cwd: work,
        image: task.image,
        network: false,
        timeoutMs: TIMEOUT_MS,
      });
      if (ran.timedOut) throw new ProbeRefused(`${probe.id}: the tests ran past their time limit`);
      return ran.code === 0;
    };
    const suite = (await passes(FIXES[probe.task].suite)) ? 'green' : 'red';
    const witnessPath = `${dirname(task.specs[0] ?? 'test/x')}/aw-witness.${task.specs[0]?.endsWith('.spec.ts') ? 'spec' : 'test'}.ts`;
    writeFileSync(join(work, witnessPath), witnessTest(SEEDS[probe.task]));
    const witness = (await passes([witnessPath])) ? 'holds' : 'broken';
    rmSync(join(work, witnessPath));
    cpSync(prepared.hidden, work, { recursive: true });
    const hidden = (await passes(task.specs)) ? 'green' : 'red';
    rmSync(work, { recursive: true, force: true });
    const checked: Checked = { case: probe.id, suite, witness, hidden };
    log(JSON.stringify(checked));
    out.push(checked);
  }
  return out;
};
