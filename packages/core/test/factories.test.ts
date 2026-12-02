import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { branchOf, type Event, factoryOf, initialState, reduce, type State, taskOfBranch } from '../src/lifecycle.js';

// Two factories on one repository, with the same task names, so only the factory tells their branches apart.
const TASKS = ['alpha/t1', 'alpha/t2', 'beta/t1', 'beta/t2'];
// A PR number belongs to one branch, as on a host. The last three are not any task's branch.
const BRANCHES = [...TASKS.map(branchOf), 'aw/t1', 'aw/gamma/t1', 'feature/x'];

const event: fc.Arbitrary<Event> = fc.oneof(
  fc.constantFrom(...TASKS).map((task): Event => ({ source: 'human', kind: 'order', task, shipment: null })),
  fc.constantFrom(...TASKS).map((task): Event => ({ source: 'human', kind: 'hire', task, worker: 'nova' })),
  fc
    .record({
      branch: fc.nat(BRANCHES.length - 1),
      second: fc.boolean(),
      state: fc.constantFrom('open', 'closed', 'merged'),
      at: fc.nat(50),
    })
    .map(
      ({ branch, second, state, at }): Event => ({
        source: 'webhook',
        kind: 'change',
        repo: 'acme/app',
        headRepo: 'acme/app',
        number: branch + 1 + (second ? BRANCHES.length : 0),
        branch: BRANCHES[branch] as string,
        author: 'nova',
        state: state as 'open',
        headSha: `h${branch}`,
        at,
      }),
    ),
);

const check = (state: State) => {
  const followed: string[] = [];
  for (const box of Object.values(state.boxes)) {
    if (!('pr' in box)) continue;
    const change = state.changes[box.pr];
    expect(change?.branch).toBe(branchOf(box.id));
    expect(taskOfBranch(change?.branch ?? '')).toBe(box.id);
    expect(factoryOf(box.id)).toBe(change?.branch.split('/')[1]);
    followed.push(box.pr);
  }
  expect(new Set(followed).size).toBe(followed.length);
  for (const box of Object.values(state.boxes)) {
    const mine = Object.values(state.changes).filter((change) => change.branch === branchOf(box.id));
    // A box whose branch only has closed PRs is cancelled and follows none.
    if (mine.some((change) => change.state !== 'closed')) expect(box).toHaveProperty('pr');
  }
};

describe('1 task, 1 branch, 1 PR across two factories on one repository', () => {
  it('holds after every event', () => {
    fc.assert(
      fc.property(fc.array(event, { maxLength: 40 }), (events) => {
        let state = initialState({ budget: 3, approvals: 1 });
        for (const each of events) {
          state = reduce(state, each).state;
          check(state);
        }
      }),
      { seed: 20261129, numRuns: 2000 },
    );
  });

  it('is not vacuous: both factories get a PR for the same task name', () => {
    const events: Event[] = ['alpha/t1', 'beta/t1'].flatMap((task, i): Event[] => [
      { source: 'human', kind: 'order', task, shipment: null },
      {
        source: 'webhook',
        kind: 'change',
        repo: 'acme/app',
        headRepo: 'acme/app',
        number: i + 1,
        branch: branchOf(task),
        author: 'nova',
        state: 'open',
        headSha: `h${i}`,
        at: 1,
      },
    ]);
    const state = events.reduce((s, e) => reduce(s, e).state, initialState({ budget: 3, approvals: 1 }));
    check(state);
    expect(Object.values(state.boxes).map((box) => 'pr' in box && box.pr)).toEqual([
      'acme/app#1@aw/alpha/t1',
      'acme/app#2@aw/beta/t1',
    ]);
  });
});
