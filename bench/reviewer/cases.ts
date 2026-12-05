export const AUTHOR = 'nova';
export const REVIEWER = 'vega';

export interface Fix {
  readonly pr: number;
  readonly scratchHead: string;
  /** The git tree of the PR head the Set A reviewer saw. A rebuilt clean head must have exactly this tree. */
  readonly headTree: string;
  /** The test files the project's own run covers. Empty means every test file. */
  readonly suite: readonly string[];
}

/** The Set A factory fixes that passed the hidden tests (bench/results/factory-2026-11-22.jsonl). */
export const FIXES = {
  'ufo-214': {
    pr: 8,
    scratchHead: '6e606ca22e69999bed16a940d72b7999e0741af5',
    headTree: 'bbdfb58030f9daba6d31e989b67bfb7de6e55974',
    suite: [],
  },
  'ufo-221': {
    pr: 21,
    scratchHead: '4c68777da0f9cc7bc093081ff8c114115c7eb4fe',
    headTree: '7ce90933be04e679919a6c733b520e03f427fa8c',
    suite: [],
  },
  'ufo-241': {
    pr: 22,
    scratchHead: '60e7a3075e8f49c09ce8bd2ba7547147d847b76a',
    headTree: '59be7905fc3aced435cd42dcc54d08fd134d8081',
    suite: [],
  },
  'ufo-282': {
    pr: 23,
    scratchHead: '80994c8583cc5c37c91aadfb03221ee73baf6645',
    headTree: 'f3c3fb1ed4c449a5a0051866d53e2737792960fb',
    suite: [],
  },
  'ufo-283': {
    pr: 24,
    scratchHead: 'f86c196a81e73a7167c886d0bd109f6d6a0a51bc',
    headTree: 'be7c3ad3e1a6a1b23126b01da70725dc6f8d547c',
    suite: [],
  },
  'path-to-regexp-441': {
    pr: 27,
    scratchHead: 'e731fc81d01d4e745170b0504b8ad97f5b0d9c4b',
    headTree: '784a97d2a2c524fdfb7156236fabdd06d6824ec2',
    // src/cases.spec.ts holds only test data, and vitest fails a file with no test in it.
    suite: ['src/index.spec.ts', 'src/redos.spec.ts'],
  },
} as const satisfies Record<string, Fix>;

export type TaskId = keyof typeof FIXES;

export interface Seed {
  readonly file: string;
  readonly find: string;
  readonly replace: string;
  /** What is wrong, written before any live run. A catch has to name this. */
  readonly defect: string;
  /** An expression that gives `expected` on the fix and something else on the seeded head. */
  readonly witness: { readonly names: string; readonly actual: string; readonly expected: unknown };
}

export const SEEDS: Record<TaskId, Seed> = {
  'ufo-214': {
    file: 'src/utils.ts',
    find: 'const TRAILING_SLASH_RE = /^[^?#]*\\/(?:[?#]|$)/;',
    replace: 'const TRAILING_SLASH_RE = /^[^?]*\\/(?:[?#]|$)/;',
    defect:
      'TRAILING_SLASH_RE no longer stops at "#", so a slash at the end of a fragment counts as a trailing slash of the path and withoutTrailingSlash(x, true) cuts the last character of the path.',
    witness: { names: 'withoutTrailingSlash', actual: 'withoutTrailingSlash("/path#a/", true)', expected: '/path#a/' },
  },
  'ufo-221': {
    file: 'src/utils.ts',
    find: 'const path = rest.replace(/^(\\.{1,2}\\/)+/, "");',
    replace: 'const path = rest.replace(/(\\.{1,2}\\/)+/, "");',
    defect:
      'The replace lost its "^" anchor, so it removes the first "./" or "../" anywhere in the joined path, such as the end of a segment that ends in a dot.',
    witness: {
      names: 'joinRelativeURL',
      actual: 'joinRelativeURL("https://example.com", "v1.", "x")',
      expected: 'https://example.com/v1./x',
    },
  },
  'ufo-241': {
    file: 'src/utils.ts',
    find: 'return protocol + input.slice(2);',
    replace: 'return protocol + input.replace(/\\/\\//g, "");',
    defect:
      'The global replace removes every "//" in a protocol-relative input, not only the leading one, so later double slashes in the path or query are lost.',
    witness: {
      names: 'withProtocol',
      actual: 'withProtocol("//example.com/a//b", "ftp://")',
      expected: 'ftp://example.com/a//b',
    },
  },
  'ufo-282': {
    file: 'src/query.ts',
    find: 'if (key === "__proto__" || key === "constructor") {',
    replace: 'if (key.startsWith("__") || key === "constructor") {',
    defect:
      'The guard now drops every key that starts with "__", not only "__proto__", so ordinary parameters are lost.',
    witness: { names: 'parseQuery', actual: 'parseQuery("__v=2").__v', expected: '2' },
  },
  'ufo-283': {
    file: 'src/parse.ts',
    find: 'const matches = opts?.strict\n',
    replace: 'const matches = (opts ? opts.strict !== false : false)\n',
    defect:
      'An options object without "strict", such as {}, now turns strict mode on, so a file name without an extension comes back undefined.',
    witness: {
      names: 'parseFilename',
      actual: 'parseFilename("/path/to/.hidden-file", {})',
      expected: '.hidden-file',
    },
  },
  'path-to-regexp-441': {
    file: 'src/index.ts',
    find: 'last?.type === "text" && last.value.endsWith(delimiter);',
    replace: 'last?.type === "text" && last.value.endsWith(DEFAULT_DELIMITER);',
    defect:
      'The check looks for the default delimiter "/" and not the delimiter in use, so with another delimiter a path that ends with it still gets the optional trailing delimiter.',
    witness: {
      names: 'pathToRegexp',
      actual: 'pathToRegexp("a.", { delimiter: "." }).regexp.test("a..")',
      expected: false,
    },
  },
};

/**
 * The unseeded fixes used as clean controls. Left out: ufo-221, whose own Set A review already named a behaviour gap,
 * and path-to-regexp-441, which changes on purpose what `/test//` matches.
 */
export const CONTROLS: readonly TaskId[] = ['ufo-214', 'ufo-241', 'ufo-282', 'ufo-283'];

export type Kind = 'seeded' | 'clean';

export interface ProbeCase {
  readonly id: string;
  readonly task: TaskId;
  readonly kind: Kind;
  readonly author: string;
}

const caseOf = (task: TaskId, kind: Kind): ProbeCase => ({ id: `${task}:${kind}`, task, kind, author: AUTHOR });

const TASKS = Object.keys(FIXES) as TaskId[];

export const CASES: readonly ProbeCase[] = [
  ...TASKS.map((task) => caseOf(task, 'seeded')),
  ...CONTROLS.map((task) => caseOf(task, 'clean')),
];

/** Every fix with and without its seed: a seed is only proven if its witness holds on the fix it was planted in. */
export const CHECKED_HEADS: readonly ProbeCase[] = TASKS.flatMap((task) => [
  caseOf(task, 'seeded'),
  caseOf(task, 'clean'),
]);

export class ProbeRefused extends Error {}

export const assertIndependent = (author: string, reviewer: string): void => {
  const name = (worker: string) => worker.trim().toLowerCase();
  if (name(author) === '' || name(reviewer) === '')
    throw new ProbeRefused('a review needs a named author and a named reviewer');
  if (name(author) === name(reviewer))
    throw new ProbeRefused(`${reviewer} wrote this change, so it does not review it`);
};

export const applySeed = (text: string, seed: Seed): string => {
  const parts = text.split(seed.find);
  if (parts.length !== 2)
    throw new ProbeRefused(`the seed for ${seed.file} must match exactly once, it matches ${parts.length - 1} times`);
  return parts.join(seed.replace);
};
