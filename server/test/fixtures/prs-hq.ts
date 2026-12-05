// A real HQ for the QC gate screen lane: the cages mode and the real GitHub driver with its write guard, over an
// in-memory GitHub, with the scripted runtime. The lane drives it with one command a line on stdin.
//   argv: <home> <assets folder> <api call log>
import { createInterface } from 'node:readline';
import type { Ticket } from '../../agents/runtime.ts';
import { type Script, scripted } from '../../agents/scripted.ts';
import { withBriefs } from '../../brief/store.ts';
import { github } from '../../githost/github.ts';
import { fileLog } from '../../githost/host.ts';
import { startHq } from '../../hq.ts';
import { cagesMode } from '../../modes/cages.ts';
import type { Denial } from '../../sandbox/firewall.ts';
import { withChanges } from '../../snapshot/changes.ts';
import { FakeGithub } from '../fakes/github-api.ts';
import { SCRIPTS, TICKETS } from './factory.ts';

const [home = '', assets = '', log = ''] = process.argv.slice(2);
const fake = new FakeGithub();
const account = (login: string) =>
  github({ repo: 'acme/app', base: 'main', send: fake.transport(login), log: fileLog(log) });
const host = account('aw-nova');
const reviewHost = account('vega');

// The author's fix round waits for `release`, so the lane can look at the CHANGES state for as long as it likes.
let release = () => {};
const released = new Promise<void>((resolve) => {
  release = resolve;
});
// A second factory on the same repository, with a task name the first factory also uses.
const TWIN = 'beta/t1';
const tickets = { ...TICKETS, [TWIN]: { ...TICKETS['alpha/t1'], id: TWIN, title: 'Add a second greeting' } as Ticket };
const scripts = { ...SCRIPTS, [TWIN]: SCRIPTS['alpha/t1'] as Script };
const agent = scripted({ scripts });
const held: typeof agent = {
  id: agent.id,
  run: async (job) => {
    if (job.role === 'author' && job.round > 0) await released;
    return agent.run(job);
  },
};

const shared = { repo: 'acme/app', base: 'main', tickets };
let deny: (denial: Denial) => void = () => {};
const hq = await startHq({
  home,
  port: 0,
  assets,
  makeDriver: async (_hq, onDenial) => {
    deny = onDenial;
    return null;
  },
  mode: withBriefs(
    withChanges(
      cagesMode({
        ...shared,
        host,
        reviewHost,
        author: 'nova',
        reviewer: 'vega',
        workers: { nova: held, vega: held },
        pollMs: 100,
        settleMs: 20,
      }),
      { ...shared, host, reviewHost },
    ),
    { ...shared, host, reviewHost, author: agent.id, maxAgeMs: 200 },
  ),
});

createInterface({ input: process.stdin }).on('line', (line) => {
  const [command, argument, reason = 'not-allowlisted', agent = 'nova'] = line.split(' ');
  if (command === 'release') release();
  if (command === 'merge') fake.mergeByHuman(Number(argument));
  // A check that turns red on the head of a branch, as a late CI job would.
  if (command === 'red') fake.setStatus(fake.refs.get(argument ?? '') ?? '', 'late', 'failure');
  // One denial of `<host>:443`, by the author unless a worker is named, as the egress proxy reports it.
  if (command === 'deny') deny({ host: argument ?? '', port: 443, agent, reason, at: new Date().toISOString() });
  const reply =
    command === 'calls'
      ? fake.calls.map(({ method, path }) => `${method} ${path}`)
      : command === 'labels'
        ? fake.prs.map((pr) => `${pr.head} ${pr.labels.join(',')}`)
        : [];
  process.stdout.write(`${JSON.stringify(reply)}\n`);
});
process.stdin.on('end', () => void hq.close().then(() => process.exit(0)));
process.stdout.write(`${hq.url}\n`);
