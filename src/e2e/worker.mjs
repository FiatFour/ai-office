import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { artboardSpec } from './canvas-compare.mjs';
import { screenGates } from './gates.mjs';
import { launch, OUT, ROOT } from './harness.mjs';
import { startFactory } from './prs.mjs';

/**
 * The worker file on a live run: key 1 opens the first worker, and the station it shows is the one the floor draws the
 * box at. Then its tabs: the work order of the PR, the sandbox with a refused site that Allow answers, and a worker
 * with no cage. The terminal tab in a real cage, and the artboard compare of this screen, are in `terminal.mjs`, which needs docker.
 */

const TASK = 'alpha/t2';

export const WORKER_SPEC = artboardSpec({
  name: 'AgentSheet',
  dir: join(ROOT, 'docs', 'review', 'P3-13'),
  minEntries: 8,
});

/** @param {import('playwright').Page} page */
const sheet = (page) =>
  page.evaluate(() => {
    const chip = document.querySelector('[data-testid="worker-station"]');
    return {
      worker: document.querySelector('.wk-body')?.getAttribute('data-worker') ?? null,
      station: chip?.getAttribute('data-station') ?? null,
      task: chip?.getAttribute('data-task') ?? null,
      url: location.search + location.hash,
    };
  });

/** @param {import('playwright').Browser} browser */
export const runWorkerLane = async (browser) => {
  /** @type {string[]} */
  const problems = [];
  const expect = (/** @type {boolean} */ holds, /** @type {string} */ what) => {
    if (!holds) problems.push(what);
  };
  mkdirSync(OUT, { recursive: true });
  const factory = await startFactory();
  try {
    await factory.order(TASK);
    await factory.until('CHANGES');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    /** @type {string[]} */
    const writes = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET') writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
    const shot = (/** @type {string} */ name) =>
      page.screenshot({ path: join(OUT, `worker-${name}.png`), fullPage: true });

    await page.goto(`${factory.url}/?lang=en`);
    await page.waitForSelector(`[data-box="${TASK}"]`);
    const boxes = await page.$$eval(`[data-box="${TASK}"]`, (nodes) =>
      nodes.map((n) => n.getAttribute('data-station')),
    );
    expect(boxes.length === 1, `the floor draws ${TASK} ${boxes.length} times`);
    const crew = await page.$$eval('.crew-row b', (nodes) => nodes.map((n) => n.textContent?.toLowerCase() ?? ''));
    expect(crew.length >= 2, `the crew list holds ${crew}`);

    await page.keyboard.press('1');
    await page.waitForSelector('.wk[data-phase="done"] .wk-body');
    const first = await sheet(page);
    expect(first.worker === crew[0], `key 1 opened ${first.worker}, the first of ${crew}`);
    expect(first.url === `?lang=en&worker=${crew[0]}#/worker`, `the address is ${first.url}`);
    expect(
      first.station === boxes[0] && first.task === TASK,
      `the file puts ${first.task} at ${first.station}, the floor at ${boxes}`,
    );
    await shot('sheet');

    await page.keyboard.press('2');
    await page.waitForFunction(
      (name) => document.querySelector('.wk-body')?.getAttribute('data-worker') === name,
      crew[1],
    );
    const next = await sheet(page);
    expect(
      next.station === boxes[0] && next.task === TASK,
      `the second file puts ${next.task} at ${next.station}, the floor at ${boxes}`,
    );
    await page.keyboard.press('9');
    expect((await sheet(page)).worker === crew[1], 'key 9 changed the file with no ninth worker');

    // A digit typed into a field is text. The terminal takes its keys through a textarea.
    for (const tag of ['textarea', 'input']) {
      await page.evaluate((name) => {
        const field = document.body.appendChild(document.createElement(name));
        field.id = 'typed';
        field.focus();
      }, tag);
      await page.keyboard.press('1');
      expect((await page.inputValue('#typed')) === '1', `the digit did not reach the ${tag}`);
      expect((await sheet(page)).worker === crew[1], `typing 1 in a ${tag} switched the file`);
      await page.evaluate(() => document.getElementById('typed')?.remove());
    }

    await page.goto(`${factory.url}/?lang=en&worker=${crew[0]}#/worker`);
    await page.waitForSelector('.wk[data-phase="done"] .wk-body');
    expect((await page.$('[data-testid="worker-no-cage"]')) !== null, 'a worker with no cage was offered a terminal');
    expect((await page.$('[data-terminal]')) === null, 'a terminal started with no cage');

    await page.click('[data-tab="order"]');
    await page.waitForSelector('[data-testid="worker-order"]');
    const clicked = (await sheet(page)).url;
    expect(clicked === `?lang=en&worker=${crew[0]}&tab=order#/worker`, `after a tab click the address is ${clicked}`);
    await page.reload();
    await page.waitForSelector('.wk[data-phase="done"] .wk-body');
    expect((await page.$('[data-testid="worker-order"]')) !== null, 'a reload lost the open tab');
    const orderText = await page.textContent('[data-testid="worker-order"]');
    expect(
      (orderText ?? '').includes(`aw/${TASK}`) && (orderText ?? '').includes('#1'),
      `the work order shows ${orderText}`,
    );
    expect(
      (await page.textContent('[data-testid="worker-order-station"]')) ===
        (await page.textContent('[data-testid="worker-station"]')),
      'the work order and the profile name different stations',
    );

    await page.click('[data-tab="sandbox"]');
    await page.waitForSelector('[data-testid="worker-no-sites"]');
    await factory.tell('deny example.org');
    await page.waitForSelector('[data-site="example.org:443"][data-state="blocked"]');
    await shot('sandbox-blocked');
    const before = writes.length;
    await page.click('[data-site="example.org:443"] [data-op="allow"]');
    await page.waitForSelector('[data-site="example.org:443"][data-state="noItem"]');
    expect(writes.slice(before).join() === 'POST /api/actions/allow', `Allow sent ${writes.slice(before)}`);
    expect(
      (await page.$('[data-site="example.org:443"] [data-op]')) === null,
      'a site with no open item still has buttons',
    );
    await shot('sandbox-no-item');

    // HQ keeps one item per site, naming the last worker it refused there. Both files must still show it as open.
    for (let n = 0; n < 3; n += 1) await factory.tell('deny shared.example');
    await factory.tell('deny shared.example not-allowlisted vega');
    await factory.tell('deny marker.example');
    await page.waitForSelector('[data-site="marker.example:443"]');
    const shared = () =>
      page.$eval('[data-site="shared.example:443"]', (row) =>
        [
          row.getAttribute('data-state'),
          ...[...row.querySelectorAll('[data-op]')].map((b) => b.getAttribute('data-op')),
        ].join(),
      );
    expect((await shared()) === 'blocked,allow,dismiss', `${crew[0]}, refused first, reads ${await shared()}`);

    const refuse = '**/api/actions/dismiss';
    await page.route(refuse, (route) => route.fulfill({ status: 400, json: { error: 'not today' } }));
    await page.click('[data-site="shared.example:443"] [data-op="dismiss"]');
    await page.waitForSelector('.wk-panel [role="alert"]');
    await page.keyboard.press('2');
    await page.waitForFunction(
      (name) => document.querySelector('.wk-body')?.getAttribute('data-worker') === name,
      crew[1],
    );
    expect((await page.$('.wk-panel [role="alert"]')) === null, "one worker's refusal is shown on the next file");
    const switched = (await sheet(page)).url;
    expect(
      switched === `?lang=en&worker=${crew[1]}&tab=sandbox#/worker`,
      `after a key switch the address is ${switched}`,
    );
    expect((await shared()) === 'blocked,allow,dismiss', `${crew[1]}, refused last, reads ${await shared()}`);
    await page.unroute(refuse);

    await page.click('[data-tab="messages"]');
    await page.waitForSelector('.wk-notes, [data-testid="worker-no-notes"]');
    await page.goto(`${factory.url}/?lang=en&worker=${crew[1]}&tab=messages#/worker`);
    await page.waitForSelector('.wk-notes');
    const notes = await page.$$eval('.wk-notes li', (nodes) => nodes.map((n) => n.textContent ?? ''));
    expect(
      notes.some((note) => note.includes('Asked for changes.')),
      `the reviewer's messages are ${notes}`,
    );
    await shot('messages');

    await page.goto(`${factory.url}/?lang=en&worker=nobody#/worker`);
    await page.waitForSelector('[data-testid="worker-missing"]');

    for (const tab of ['terminal', 'order', 'sandbox', 'messages']) {
      const verdict = await screenGates({
        browser,
        url: factory.url,
        screen: 'worker',
        search: `&worker=${crew[0]}&tab=${tab}`,
      });
      expect(verdict.ok, `screen gates on the ${tab} tab: ${verdict.problems.join('; ')}`);
    }

    const posts = writes.filter((write) => write !== 'POST /api/actions/allow');
    expect(posts.join() === 'POST /api/actions/dismiss', `besides Allow the screen wrote ${posts}`);
    await ctx.close();
  } finally {
    await factory.stop();
  }
  return {
    ok: problems.length === 0,
    note:
      problems.length === 0
        ? `key 1 and key 2 opened the first and second worker of a live run, both files put ${TASK} where the floor draws it, the order, sandbox (refused site, then Allow closed its item; a site two workers were refused stays blocked on both files) and messages tabs read the host's facts, a worker with no cage got no terminal. Screenshots in ${OUT}`
        : problems.join('; '),
  };
};

if (import.meta.main) {
  const browser = await launch();
  try {
    const verdict = await runWorkerLane(browser).catch((error) => ({
      ok: false,
      note: String(error.message ?? error).split('\n')[0],
    }));
    console.log(`${verdict.ok ? 'PASS' : 'FAIL'} worker lane: ${verdict.note}`);
    process.exitCode = verdict.ok ? 0 : 1;
  } finally {
    await browser.close();
  }
}
