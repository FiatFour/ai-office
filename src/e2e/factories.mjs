import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { launch, OUT } from './harness.mjs';
import { startFactory } from './prs.mjs';

/**
 * Two factories, `alpha` and `beta`, each with a task `t1` on one repository, on a real HQ
 * (server/test/fixtures/prs-hq.ts). Under `/f/<factory>/` the floor, the action items, the PR list and the merge brief
 * show that factory only. `/` still shows both.
 */

const FACTORIES = ['alpha', 'beta'];
const task = (/** @type {string} */ factory) => `${factory}/t1`;

/** @param {import('playwright').Browser} browser */
export const runFactoriesLane = async (browser) => {
  /** @type {string[]} */
  const problems = [];
  const same = (/** @type {unknown} */ got, /** @type {unknown} */ want, /** @type {string} */ what) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
      problems.push(`${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  };
  mkdirSync(OUT, { recursive: true });
  const factory = await startFactory();
  try {
    for (const name of FACTORIES) await factory.order(task(name));
    const deadline = Date.now() + 20_000;
    for (;;) {
      const { rows } = await (await fetch(`${factory.url}/api/changes`)).json();
      if (rows.length === 2 && rows.every((/** @type {{ stamp: string }} */ row) => row.stamp === 'READY')) break;
      if (Date.now() > deadline) throw new Error(`no two READY rows, got ${JSON.stringify(rows)}`);
      await sleep(50);
    }
    same(
      (await factory.tell('labels')).sort(),
      FACTORIES.map((name) => `aw/${task(name)} agent-works:${name}`),
      'the PRs on the host',
    );

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    /** @type {string[]} */
    const requests = [];
    ctx.on('request', (request) => requests.push(request.method()));
    const prRows = async (/** @type {string} */ path, /** @type {number} */ count) => {
      await page.goto(`${factory.url}${path}?lang=en#/prs`);
      await page.waitForSelector('.prs[data-phase="done"]', { timeout: 20_000 });
      const titles = await page.$$eval('.prs-row-text b', (nodes) => nodes.map((n) => n.textContent ?? '').sort());
      same(titles.length, count, `PR rows at ${path}`);
      return titles;
    };
    const boxes = () => page.$$eval('[data-box]', (nodes) => nodes.map((n) => n.getAttribute('data-box') ?? '').sort());
    const briefLinks = () =>
      page.$$eval('[data-testid="action-brief"]', (nodes) =>
        nodes.map((n) => new URLSearchParams((n.getAttribute('href') ?? '').split('#')[0]).get('task')).sort(),
      );

    const both = await prRows('/', 2);
    const seen = [];
    for (const name of FACTORIES) {
      const titles = await prRows(`/f/${name}/`, 1);
      seen.push(...titles);
      const branch = await page.textContent('.prs-detail .prs-ref');
      same(branch?.includes(`aw/${task(name)}`), true, `the branch on the PR card of ${name} reads ${branch}`);
      await page.screenshot({ path: join(OUT, `factories-prs-${name}.png`), fullPage: true });

      await page.goto(`${factory.url}/f/${name}/?lang=en`);
      await page.waitForSelector('[data-box]');
      same(await boxes(), [task(name)], `the boxes on the floor of ${name}`);
      await page.screenshot({ path: join(OUT, `factories-floor-${name}.png`) });
      await page.click('[data-testid="open-actions"]');
      await page.waitForSelector('[data-testid="action-brief"]');
      same(await briefLinks(), [task(name)], `the briefs in the action items of ${name}`);
      await page.click('[data-testid="action-brief"]');
      await page.waitForSelector('[data-brief="ready"]', { timeout: 20_000 });
      same(
        page.url(),
        `${factory.url}/f/${name}/?lang=en&task=${encodeURIComponent(task(name))}#/merge-brief`,
        'the address the ready action item opened',
      );
      await page.click('.mb a[href$="#/prs"]');
      await page.waitForSelector('.prs[data-phase="done"]');
      same(new URL(page.url()).pathname, `/f/${name}/`, 'the factory after the link back to the PRs');

      await page.goto(`${factory.url}/f/${name}/?lang=en#/action-items`);
      await page.waitForSelector('[data-testid="action-brief"]');
      same(await briefLinks(), [task(name)], `the action items screen of ${name}`);

      const foreign = FACTORIES.find((other) => other !== name) ?? '';
      await page.goto(`${factory.url}/f/${name}/?lang=en&task=${encodeURIComponent(task(foreign))}#/merge-brief`);
      await page.waitForSelector('.mb[data-phase="done"]');
      same(await page.$$eval('[data-brief]', (nodes) => nodes.length), 0, `the brief of ${foreign} under ${name}`);
    }
    same(seen.sort(), both, 'the PRs of the two factories together');
    await page.goto(`${factory.url}/?lang=en`);
    await page.waitForSelector('[data-box]');
    same(await boxes(), FACTORIES.map(task), 'the boxes on the floor of the whole HQ');
    await prRows('/f/gamma/', 0);

    same(
      requests.filter((method) => method !== 'GET'),
      [],
      'browser requests that are not a GET',
    );
    const merges = (await factory.tell('calls')).filter((call) => /\/merges?(\?|\/|$)/.test(call));
    same(merges, [], 'merge calls to the host');
    await ctx.close();
  } finally {
    await factory.stop();
  }
  return {
    ok: problems.length === 0,
    note:
      problems.length === 0
        ? `two factories with a task t1 each on one repository: two branches, two labelled PRs, and under /f/<factory>/ the floor, action items, PR list and merge brief of that factory only. Screenshots in ${OUT}`
        : problems.join('; '),
  };
};

if (import.meta.main) {
  const browser = await launch();
  try {
    const verdict = await runFactoriesLane(browser).catch((error) => ({
      ok: false,
      note: String(error.message ?? error).split('\n')[0],
    }));
    console.log(`${verdict.ok ? 'PASS' : 'FAIL'} factories lane: ${verdict.note}`);
    process.exitCode = verdict.ok ? 0 : 1;
  } finally {
    await browser.close();
  }
}
