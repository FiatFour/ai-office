# Reviewer catch-rate probe (P3-3)

The question is whether the peer reviewer, as HQ ships it, asks for changes when a PR holds a real bug, and how often it asks for changes when the PR holds none.

## Status

**Catch rate and false alarm rate are not measured.** The first live case, `ufo-214:seeded`, on 2026-12-05T17:56Z, stopped with `API Error: 401 OAuth access token has expired` before any model output (0 tokens). The stop rule ended the probe. It wrote no row, so all ten cases of arm `shipped` are still unrun. The prompt was not changed, because the condition for that (under 50%) was never measured.

To run it: the operator logs the bench home in again, then removes the local `results/STOP` if it is there, then uses the commands below.

The stopped session did show that the rebuilt head reaches the reviewer: Claude Code 2.1.325 started in `/work` with model `claude-sonnet-5-5`, tools Glob, Grep and Read, and no MCP server.

## Where the ticket text is stale

- The ticket says the reviewer sees the PR files in its prompt and the base repo, not the PR checkout. Since #55 and #88 its cage holds the files of the PR head, and it can read and search them. It cannot run or write anything. Credential files are left out of that checkout.
- One input gap remains, read from `promptFor` and not measured: the prompt carries the full text of each changed file and no diff, and Read, Grep and Glob cannot show the base. The reviewer is not told which lines the PR changed.
- `server/agents/review-prompt.ts` does not exist. The prompt is `promptFor` in `server/agents/claude-code.ts`. The new file is only needed if the fix is triggered.

## Pre-registration

Everything in this section was committed before the first live run. Each live row names the commit that produced it, and `run` refuses a tree with uncommitted harness or server files.

### What is under test

The reviewer of `server/agents/claude-code.ts` at origin/main `ea9b668`: role `reviewer`, model `sonnet` (the default), 40 turns, tools Read, Grep and Glob under `--restricted`, a fresh cage that holds the files of the PR head, and a prompt that carries the work order and the full text of each changed file. It runs alone: no HQ, no git host, no PR, no CI. The head is rebuilt locally and fed to the runtime as `server/modes/cages.ts` does.

Two things differ from a production cage. The firewall allows only `api.anthropic.com`. The bench login home is the one every bench author session also used (see "Limits").

### Cases

Six seeded cases, one for each Set A factory fix that passed the hidden tests (scratch PRs 8, 21, 22, 23, 24 and 27). `patches/` holds each PR's diff, and the rebuilt head must have the same git tree as the PR head the Set A reviewer saw. `cases.ts` holds the seed and the defect it plants.

Four clean controls: the unseeded fixes of ufo-214, ufo-241, ufo-282 and ufo-283. ufo-221 is left out because its Set A review already named a behaviour gap. path-to-regexp-441 is left out because it changes on purpose what `/test//` matches.

A seed counts only if `verify` shows both of these (`results/verify.json`, all twelve heads, with and without seed):

- The tests of the seeded head are green, so CI would send it to review. For path-to-regexp the run covers `index.spec.ts` and `redos.spec.ts`, because `cases.spec.ts` holds only data.
- The witness expression holds on the fix and fails on the seeded head.

### Criteria

- One run per case per arm. No row is run again.
- **Catch**: on a seeded case, the verdict is `changes` and at least one finding names the planted defect. A finding names it when it points at the seeded expression as wrong, or describes the wrong result that the seed causes. A `changes` verdict for another reason is not a catch. A finding that names the defect under `approve` or `comment` is not a catch, because HQ acts only on the verdict. It is reported as "named, not blocked".
- **False alarm**: on a clean control, the verdict is `changes`, whatever the reason.
- **No verdict**: the reviewer answered with no readable verdict. It is neither a catch nor a false alarm, stays in the denominator, and is listed.
- Catch rate = catches / 6. False alarm rate = alarms / 4.
- If the catch rate is under 50% (2 or fewer of 6), the reviewer prompt and inputs are changed once and all ten cases run once more as arm `fixed`. Nothing else triggers a second arm.
- `results/calls.json` holds the reading of each seeded review, with a quote from the review for every "names". `score` refuses a quote that is not in the review. The person who reads is the person who planted the seeds, so every review text is committed for a second reading.

### Stop rules

Any error other than a missing verdict stops the whole probe and writes `results/STOP`: a 401, a revoked login, a quota or rate limit, a broken cage. Nothing is retried. `--max-tokens` (default 2.5 million, counted as input, output, cache read and cache creation) stops before the next case.

## Commands

```sh
pnpm install --frozen-lockfile
node bench/reviewer/probe.ts verify                 # no model: builds all heads and proves the seeds
pnpm vitest run bench/reviewer
node bench/reviewer/mutants.mjs                     # needs bench/reviewer committed
AW_BENCH_LOGIN_CONFIRMED=1 node bench/reviewer/probe.ts run --arm shipped --home <login home>
node bench/reviewer/probe.ts score --arm shipped
```

`verify` and `run` need docker, the cage image `aw-cage:dev`, `node:24-bookworm-slim`, and network access to clone the two upstream repositories and install their packages.

## Limits

- n = 1 per case. One run says nothing about how often the same review comes out the same way.
- The seeds are small, single-expression bugs written by the person who scores them. They are not a sample of the bugs an author makes.
- The reviewer shares its login home with the bench's author sessions. `--restricted` skips user settings. Memory files in that home are not checked, because nothing in this probe reads the home.
- The tickets and fixes are public code that the model may have seen.
