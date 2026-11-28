import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { artboardSpec, canvasCompare } from './canvas-compare.mjs';
import { connectFrom, ensureImage, fixture, post } from './firewall.mjs';
import { screenGates } from './gates.mjs';
import { human, launch, OUT, ROOT, startHqFree } from './harness.mjs';
import { startFactory } from './prs.mjs';

/**
 * The Action items screen, clicked as a person would. Part one is a real HQ, a real cage and the real egress proxy:
 * a denial, Allow, the retry gets through, a paused worker stays paused until Resume, and a fronting host gets no Allow.
 * Part two is the scripted factory: the ready ticket with its short brief, the filters, and the artboard compare.
 * The one request that leaves this computer is the retry after Allow, a TCP connection to github.com:443 that sends nothing.
 */

const SITE = 'github.com';
const FRONTED = 'fronted.example';
const run = promisify(execFile);

export const ACTION_ITEMS_SPEC = artboardSpec({
  name: 'ActionItems',
  dir: join(ROOT, 'docs', 'review', 'P3-19'),
  minEntries: 8,
});

/** A CONNECT to an allowed host, then a TLS hello under another name. @param {string} container */
const front = async (container) => {
  const script = `const u=new URL(process.env.HTTPS_PROXY);const r=require('http').request({host:u.hostname,port:u.port,method:'CONNECT',path:'${SITE}:443',timeout:8000});r.on('connect',(res,s)=>{console.log(res.statusCode);const t=require('tls').connect({socket:s,servername:'${FRONTED}'});t.on('error',()=>{});t.on('close',()=>process.exit(0))});r.on('error',e=>{console.log(e.code);process.exit(0)});r.end();setTimeout(()=>process.exit(0),8000)`;
  return (await run('docker', ['exec', container, 'node', '-e', script])).stdout.trim();
};

/** Each ticket on the page with the buttons it draws. */
const tickets = (/** @type {import('playwright').Page} */ page) =>
  page.$$eval('[data-ticket]', (nodes) =>
    Object.fromEntries(
      nodes.map((node) => [
        node.getAttribute('data-ticket'),
        [...node.querySelectorAll('button')].map((button) => button.getAttribute('data-op')).join(),
      ]),
    ),
  );

const ticket = (/** @type {string} */ key) => `[data-ticket="${key}"]`;

/** @param {import('playwright').Browser} browser @param {(holds: boolean, what: string) => void} expect */
const cagePart = async (browser, expect) => {
  ensureImage();
  const dir = mkdtempSync(join(tmpdir(), 'aw-ai-'));
  const { source, config } = fixture(dir);
  const hq = await startHqFree({
    args: ['--mode', 'cages', '--config', config],
    env: { AGENT_WORKS_CAGE_IMAGE: 'aw-test-cage:1', AGENT_WORKS_ENGINE: 'docker', AGENT_WORKS_PROJECT: 'aw-e2e-ai' },
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    /** @type {string[]} */
    const wrote = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET') wrote.push(`${new URL(request.url()).pathname} ${request.postData()}`);
    });
    const paused = async () => (await hq.snapshot()).paused.join();
    const gone = (/** @type {string} */ key) => page.waitForSelector(ticket(key), { state: 'detached' });

    await hq.post(human('add_worker', { worker: 'nova' }));
    const { container } = await post(hq.url, '/api/cages', { task: 'alpha/t1', worker: 'nova', source });
    await page.goto(`${hq.url}/?lang=en`);
    await page.click('[data-testid="open-actions"]');
    await page.waitForSelector('[data-testid="ai-empty"]');

    expect((await connectFrom(container, SITE)) === '403', `${SITE} was not refused before Allow`);
    await page.waitForSelector(ticket(`website:${SITE}:443`));
    expect((await paused()) === '', 'one denial paused the worker');
    for (let n = 0; n < 2; n += 1) await connectFrom(container, SITE);
    await page.waitForSelector(ticket('paused:nova'));
    expect((await paused()) === 'nova', `three identical denials paused "${await paused()}"`);
    expect(
      JSON.stringify(await tickets(page)) ===
        JSON.stringify({ 'paused:nova': 'resume', [`website:${SITE}:443`]: 'allow,dismiss' }),
      `tickets ${JSON.stringify(await tickets(page))}`,
    );
    await page.screenshot({ path: join(OUT, 'action-items-paused.png') });
    const hud = await page.textContent('[data-testid="open-actions"]');
    expect(hud === 'Action items · 2', `the HUD button reads "${hud}"`);
    const verdict = await screenGates({ browser, url: hq.url, screen: 'action-items' });
    expect(verdict.ok, `screen gates with a paused worker and a website: ${verdict.problems.join('; ')}`);

    await page.click(`${ticket(`website:${SITE}:443`)} [data-op="allow"]`);
    await gone(`website:${SITE}:443`);
    const retry = await connectFrom(container, SITE);
    expect(retry === '200', `the retry after Allow got ${retry}, not 200`);
    expect(
      wrote.join() === `/api/actions/allow {"host":"${SITE}","port":443}`,
      `the Allow click sent ${JSON.stringify(wrote)}`,
    );
    expect((await paused()) === 'nova', 'Allow resumed the worker');
    expect((await page.$(ticket('paused:nova'))) !== null, 'the paused ticket went away on Allow');

    expect((await front(container)) === '200', 'the fronting attempt did not reach the TLS hello');
    await page.waitForSelector(ticket(`website:${FRONTED}:443`));
    expect(
      (await tickets(page))[`website:${FRONTED}:443`] === 'dismiss',
      `the fronting ticket draws ${(await tickets(page))[`website:${FRONTED}:443`]}`,
    );
    await page.screenshot({ path: join(OUT, 'action-items-fronting.png') });
    const refused = await fetch(`${hq.url}/api/actions/allow`, {
      method: 'POST',
      body: JSON.stringify({ host: FRONTED, port: 443 }),
    });
    expect(refused.status === 400, `Allow of the fronting host answered ${refused.status}`);
    await page.click(`${ticket(`website:${FRONTED}:443`)} [data-op="dismiss"]`);
    await gone(`website:${FRONTED}:443`);
    expect((await paused()) === 'nova', 'Dismiss resumed the worker');

    wrote.length = 0;
    await page.click(`${ticket('paused:nova')} [data-op="resume"]`);
    await gone('paused:nova');
    expect(wrote.join() === '/api/workers/resume {"worker":"nova"}', `the Resume click sent ${JSON.stringify(wrote)}`);
    expect((await paused()) === '', 'Resume did not lift the pause');
    await page.waitForSelector('[data-testid="ai-empty"]');
    await ctx.close();
  } finally {
    await hq.stop();
    rmSync(dir, { recursive: true, force: true });
  }
};

/** @param {import('playwright').Browser} browser @param {(holds: boolean, what: string) => void} expect */
const factoryPart = async (browser, expect) => {
  const factory = await startFactory();
  try {
    await factory.order('alpha/t2');
    await factory.until('CHANGES');
    await factory.tell('release');
    await factory.until('READY');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${factory.url}/?lang=en`);
    await page.click('[data-testid="open-actions"]');
    await page.waitForSelector('[data-testid="short-brief"]', { timeout: 20_000 });
    const rows = await page.$$eval('[data-brief-row]', (nodes) =>
      Object.fromEntries(
        nodes.map((node) => [node.getAttribute('data-brief-row'), node.querySelector('dd')?.textContent ?? '']),
      ),
    );
    expect(Object.keys(rows).join() === 'risk,changed,tests,review,before,check', `brief rows ${Object.keys(rows)}`);
    expect(
      rows.changed?.startsWith('2 files') === true && rows.tests === 'ci' && rows.review === 'vega ✓ · 2 rounds',
      `the short brief reads ${JSON.stringify(rows)}`,
    );
    await page.screenshot({ path: join(OUT, 'action-items-ready.png') });
    await page.click('[data-testid="action-brief"]');
    await page.waitForSelector('[data-brief="ready"]', { timeout: 20_000 });

    await factory.tell('deny api.stripe.com');
    await factory.tell(`deny ${FRONTED} sni-mismatch`);
    for (let n = 0; n < 3; n += 1)
      await post(factory.url, '/api/sandbox/blocked', {
        worker: 'nova',
        tool: 'Bash',
        detail: 'cat .env',
        layer: 'L1',
      });
    await page.goto(`${factory.url}/?lang=en#/action-items`);
    await page.waitForSelector('[data-testid="short-brief"]');
    await page.waitForSelector(ticket('paused:nova'));
    const listed = async () => Object.keys(await tickets(page)).join();
    const all = 'paused:nova,ready_to_merge:alpha/t2,website:api.stripe.com:443,website:fronted.example:443';
    expect((await listed()).split(',').sort().join() === all.split(',').sort().join(), `all lists ${await listed()}`);
    /** @type {Array<[string, number]>} */
    const filters = [
      ['website', 2],
      ['decision', 1],
      ['key', 0],
      ['review', 1],
      ['all', 4],
    ];
    for (const [filter, count] of filters) {
      await page.click(`[data-filter="${filter}"]`);
      const label = await page.textContent(`[data-filter="${filter}"]`);
      const drawn = Object.keys(await tickets(page)).length;
      expect(drawn === count && label?.endsWith(`· ${count}`) === true, `${filter}: ${drawn} tickets, "${label}"`);
    }
    const verdict = await screenGates({ browser, url: factory.url, screen: 'action-items' });
    expect(verdict.ok, `screen gates with every kind of ticket: ${verdict.problems.join('; ')}`);
    await page.goto(`${factory.url}/?lang=th#/action-items`);
    await page.waitForSelector('[data-testid="short-brief"]');
    await page.screenshot({ path: join(OUT, 'action-items-th.png'), fullPage: true });

    await page.goto(`${factory.url}/?lang=en#/action-items`);
    await page.waitForSelector('[data-testid="short-brief"]');
    await sleep(500);
    const compare = await canvasCompare(browser, page, { inventory: {}, text: '' }, ACTION_ITEMS_SPEC);
    await ctx.close();
    return compare;
  } finally {
    await factory.stop();
  }
};

/** @param {import('playwright').Browser} browser */
export const runActionItemsLane = async (browser) => {
  /** @type {string[]} */
  const problems = [];
  const expect = (/** @type {boolean} */ holds, /** @type {string} */ what) => {
    if (!holds) problems.push(what);
  };
  mkdirSync(OUT, { recursive: true });
  let compare = { ok: false, note: 'not run' };
  // A step that throws is one more problem, so the findings before it are still named.
  try {
    await cagePart(browser, expect);
    compare = await factoryPart(browser, expect);
  } catch (error) {
    problems.push(String(error instanceof Error ? error.message : error).split('\n')[0] ?? '');
  }
  return {
    ok: problems.length === 0,
    compare,
    note:
      problems.length === 0
        ? `a real denial became a ticket, the Allow click sent one request and the retry got 200, the paused worker stayed paused until the Resume click, the fronting host drew no Allow; the ready ticket showed its short brief and opened the merge brief; filters counted right. Screenshots in ${OUT}`
        : problems.join('; '),
  };
};

if (import.meta.main) {
  const browser = await launch();
  try {
    const verdict = await runActionItemsLane(browser);
    console.log(`${verdict.ok ? 'PASS' : 'FAIL'} action items lane: ${verdict.note}`);
    console.log(`${verdict.compare.ok ? 'PASS' : 'FAIL'} action items artboard compare: ${verdict.compare.note}`);
    process.exitCode = verdict.ok && verdict.compare.ok ? 0 : 1;
  } finally {
    await browser.close();
  }
}
