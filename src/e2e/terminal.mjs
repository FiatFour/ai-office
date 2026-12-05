import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { artboardSpec, canvasCompare } from './canvas-compare.mjs';
import { fixture, post } from './firewall.mjs';
import { screenGates } from './gates.mjs';
import { human, launch, OUT, ROOT, startHqFree } from './harness.mjs';
import { WORKER_SPEC } from './worker.mjs';

/**
 * Type in a worker's terminal and see the output, on a real HQ, a real cage and tmux in it. Then what ends a terminal:
 * the shell, a released cage, a container stopped behind HQ's back, and a closed page.
 * The only containers entered or stopped are the two this run starts.
 */

const IMAGE = process.env.AW_TERMINAL_IMAGE ?? 'aw-test-terminal:1';
const CONTEXT = join(ROOT, 'server', 'test', 'sandbox');
const SECRET = 'TYPED-SECRET-7f3a';

export const TERMINAL_SPEC = artboardSpec({
  name: 'Terminal',
  dir: join(ROOT, 'docs', 'review', 'P3-12'),
  minEntries: 8,
});

const docker = (/** @type {string[]} */ ...args) =>
  execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const ensureImage = () => {
  try {
    docker('image', 'inspect', IMAGE);
  } catch {
    execFileSync('docker', ['build', '-t', IMAGE, '-f', join(CONTEXT, 'Containerfile.terminal'), CONTEXT], {
      stdio: 'inherit',
    });
  }
};

/** The `docker exec` processes on this machine that enter `container`. Linux only, as the lane is. */
const entering = (/** @type {string} */ container) =>
  execFileSync('ps', ['-eo', 'args'], { encoding: 'utf8' })
    .split('\n')
    .filter((line) => line.includes(`exec -it`) && line.includes(container)).length;

/** The tmux clients inside the cage: killing the engine's client does not end the one it started. */
const attached = (/** @type {string} */ container) =>
  docker('exec', container, 'tmux', '-L', 'aw-person', 'list-clients').split('\n').filter(Boolean).length;

/** @param {() => boolean | Promise<boolean>} probe */
const eventually = async (probe, timeoutMs = 20_000) => {
  const deadline = Date.now() + timeoutMs;
  while (!(await probe())) {
    if (Date.now() > deadline) return false;
    await sleep(100);
  }
  return true;
};

/** The text on the terminal's screen, wrapped rows joined as drawn. */
const rows = (/** @type {import('playwright').Page} */ page) =>
  page.$$eval('.term-screen .xterm-rows > div', (nodes) => nodes.map((node) => node.textContent ?? '').join('\n'));

const shows = (/** @type {import('playwright').Page} */ page, /** @type {RegExp} */ wanted) =>
  eventually(async () => wanted.test(await rows(page)));

const run = async (/** @type {import('playwright').Page} */ page, /** @type {string} */ command) => {
  await page.keyboard.type(command);
  await page.keyboard.press('Enter');
};

const state = (/** @type {import('playwright').Page} */ page, /** @type {string} */ status) =>
  page.waitForSelector(`.term-status[data-status="${status}"]`, { timeout: 30_000 }).then(
    () => true,
    () => false,
  );

/** Every file under `dir` that holds `text`. */
const holding = (/** @type {string} */ dir, /** @type {string} */ text) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => readFileSync(file).includes(text));

/** @param {import('playwright').Browser} browser @param {(holds: boolean, what: string) => void} expect */
const lane = async (browser, expect, notes) => {
  ensureImage();
  const dir = mkdtempSync(join(tmpdir(), 'aw-term-'));
  const { source } = fixture(dir);
  const hq = await startHqFree({
    env: { AGENT_WORKS_CAGE_IMAGE: IMAGE, AGENT_WORKS_ENGINE: 'docker', AGENT_WORKS_PROJECT: 'aw-e2e-term' },
  });
  try {
    await hq.post(human('add_worker', { worker: 'nova' }));
    const nova = await post(hq.url, '/api/cages', { task: 'alpha/t1', worker: 'nova', source });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    /** @type {string[]} */
    const wrote = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET') wrote.push(request.url());
    });
    await page.goto(`${hq.url}/?lang=en#/terminal`);
    expect(await state(page, 'live'), 'the terminal did not connect');

    await run(page, 'echo "sum $((6*7)) in $(pwd) on $(cat /proc/sys/kernel/hostname)"');
    const inside = docker('inspect', '-f', '{{.Config.Hostname}}', nova.container);
    expect(await shows(page, new RegExp(`sum 42 in /work on ${inside}`)), `no output from ${inside}`);
    expect((await entering(nova.container)) === 1, `${await entering(nova.container)} processes entered the cage`);

    await run(page, `echo ${SECRET} > /dev/null; echo "history=$HISTFILE"`);
    expect(await shows(page, /history=\/dev\/null/), 'the shell keeps a history file');

    await run(page, `printf '\\033[31mRED-%s\\033[0m\\n' INK`);
    expect(await shows(page, /RED-INK/), 'no coloured line');
    const ink = await page.evaluate(() => {
      const span = [...document.querySelectorAll('.xterm-rows span')].find((one) => one.textContent === 'RED-INK');
      return span === undefined ? null : getComputedStyle(span).color;
    });
    expect(ink === 'rgb(255, 138, 128)', `red text is drawn ${ink}, so xterm's styles did not apply under HQ's policy`);

    await run(page, 'echo ไทย-$((1+1))');
    expect(await shows(page, /ไทย-2/), 'Thai did not come back');

    const width = async (/** @type {string} */ mark) => {
      await run(page, `echo ${mark}=$(tput cols)`);
      if (!(await shows(page, new RegExp(`${mark}=\\d+`)))) return 0;
      return Number(new RegExp(`${mark}=(\\d+)`).exec(await rows(page))?.[1]);
    };
    const wide = await width('wide');
    await page.setViewportSize({ width: 700, height: 900 });
    await sleep(500);
    const narrow = await width('narrow');
    expect(narrow > 0 && narrow < wide, `the cage saw ${wide} columns, then ${narrow} after the window shrank`);
    await page.setViewportSize({ width: 1440, height: 900 });
    await sleep(500);

    await run(page, 'clear; echo gates');
    expect(await shows(page, /gates/), 'no output before the gates');
    const verdict = await screenGates({ browser, url: hq.url, screen: 'terminal' });
    expect(verdict.ok, `screen gates with a live terminal: ${verdict.problems.join('; ')}`);

    // A page that opens already asking for reduced motion, as a person who set it would, and one that does not.
    for (const [motion, blinking] of /** @type {const} */ ([
      ['reduce', false],
      ['no-preference', true],
    ])) {
      const calm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: motion });
      const watched = await calm.newPage();
      await watched.goto(`${hq.url}/?lang=en#/terminal`);
      expect(await state(watched, 'live'), `no terminal with ${motion}`);
      await watched.click('.term-screen');
      // The blink is a CSS animation that is off half the time, so a still cursor is read over a second.
      const blinks = (/** @type {import('playwright').Page} */ target) =>
        target.evaluate(() =>
          document.getAnimations().some((one) => /blink/.test(/** @type {any} */ (one).animationName ?? '')),
        );
      const quiet = async (/** @type {import('playwright').Page} */ target) => {
        for (let n = 0; n < 10; n += 1) {
          if (await blinks(target)) return false;
          await sleep(100);
        }
        return true;
      };
      const seen = blinking ? await eventually(() => blinks(watched), 10_000) : await quiet(watched);
      // Some headless runners never start the blink. The still cursor is then the only claim, and it is said so.
      if (blinking && !seen)
        notes.push(
          'no blink was seen without reduced motion on this machine, so the change to reduced motion was not exercised',
        );
      else expect(seen, `with ${motion} the cursor ${blinking ? 'does not blink' : 'blinks'}`);
      if (blinking && seen) {
        await watched.emulateMedia({ reducedMotion: 'reduce' });
        expect(await quiet(watched), 'asking for reduced motion left the cursor blinking');
      }
      await calm.close();
    }
    // A cursor mid-blink would change the compare from run to run.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // One fresh prompt and nothing else, so the artboard compare reads the same screen every time.
    await run(page, 'clear');
    expect(await eventually(async () => /^bash-[\d.]+\$$/.test((await rows(page)).trim())), 'clear left text behind');
    await page.screenshot({ path: join(OUT, 'terminal-live.png') });
    const compare = await canvasCompare(browser, page, { inventory: {}, text: '' }, TERMINAL_SPEC);

    // The same terminal as the Terminal tab of the worker's file, then its gates and its artboard compare.
    // A second worker, so a digit typed into the file's terminal has a file it could wrongly open.
    await hq.post(human('add_worker', { worker: 'vega' }));
    const file = await ctx.newPage();
    await file.goto(`${hq.url}/?lang=en&worker=nova#/worker`);
    expect(await state(file, 'live'), 'the Terminal tab of the worker file did not connect');
    await run(file, 'echo "tab $((6*7)) in $(pwd)"');
    expect(await shows(file, /tab 42 in \/work/), 'no output in the Terminal tab of the worker file');
    expect(
      (await entering(nova.container)) === 2,
      `${await entering(nova.container)} processes after the second terminal`,
    );
    await run(file, 'echo two-2');
    expect(await shows(file, /two-2/), 'a digit typed in the terminal of the worker file did not reach the cage');
    const shownWorker = () => file.getAttribute('.wk-body', 'data-worker');
    expect((await shownWorker()) === 'nova', `typing 2 in the terminal opened the file of ${await shownWorker()}`);
    await file.keyboard.press('Control+Shift+Enter');
    const away = await file.evaluate(() => document.activeElement?.getAttribute('data-tab'));
    expect(away === 'terminal', `Ctrl+Shift+Enter on the worker file left focus on ${away}`);
    await file.keyboard.press('1');
    await sleep(500);
    expect(await state(file, 'live'), "the worker's own key dropped the state of its live terminal");
    await file.click('.term-screen');
    await run(file, 'clear; echo gates');
    expect(await shows(file, /gates/), 'no output before the gates of the worker file');
    const fileVerdict = await screenGates({ browser, url: hq.url, screen: 'worker', search: '&worker=nova' });
    expect(fileVerdict.ok, `screen gates on the worker file with a live terminal: ${fileVerdict.problems.join('; ')}`);
    await file.emulateMedia({ reducedMotion: 'reduce' });
    await run(file, 'clear');
    expect(await eventually(async () => /^bash-[\d.]+\$$/.test((await rows(file)).trim())), 'clear left text behind');
    await file.screenshot({ path: join(OUT, 'worker-terminal.png') });
    const fileCompare = await canvasCompare(browser, file, { inventory: {}, text: '' }, WORKER_SPEC);
    expect(fileCompare.ok, `artboard compare of the worker file: ${fileCompare.note}`);
    notes.push(`worker file artboard compare: ${fileCompare.note}`);
    await file.close();
    expect(await eventually(() => entering(nova.container) === 1), 'a closed worker file left its process running');

    await page.keyboard.press('Control+Shift+Enter');
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-cage'));
    expect(focused === nova.id, `Ctrl+Shift+Enter left focus on ${focused}`);
    await page.click('.term-screen');

    await run(page, 'exit');
    expect(await state(page, 'ended'), 'the page did not close when the shell exited');
    await page.click('[data-testid="term-reopen"]');
    expect(await state(page, 'live'), 'Open again did not connect');

    const other = await ctx.newPage();
    await other.goto(`${hq.url}/?lang=en#/terminal`);
    expect(await state(other, 'live'), 'a second page did not connect');
    expect(await eventually(() => entering(nova.container) === 2), 'two pages did not make two processes');
    await other.close();
    expect(await eventually(() => entering(nova.container) === 1), 'a closed page left its process running');
    expect(await eventually(() => attached(nova.container) === 1), `${attached(nova.container)} clients in the cage`);

    const released = await fetch(`${hq.url}/api/cages/${nova.id}`, { method: 'DELETE' });
    expect(released.ok, `releasing the cage answered ${released.status}`);
    expect(await state(page, 'stopped'), 'the page did not close when HQ released the cage');
    expect(await eventually(() => entering(nova.container) === 0), 'a process still enters the released cage');
    await page.screenshot({ path: join(OUT, 'terminal-stopped.png') });
    await page.click('[data-testid="term-reopen"]');
    expect(await state(page, 'unknown'), 'a released cage opened a terminal');

    const vega = await post(hq.url, '/api/cages', { task: 'alpha/t2', worker: 'vega', source });
    await page.click(`[data-cage="${vega.id}"]`);
    expect(await state(page, 'live'), 'the second cage did not connect');
    const third = await post(hq.url, '/api/cages', { task: 'alpha/t3', worker: 'nova', source });
    await page.click(`[data-cage="${third.id}"]`);
    expect(await state(page, 'live'), 'the third cage did not connect');
    await page.keyboard.press('Control+Shift+Enter');
    const left = await page.evaluate(() => document.activeElement?.getAttribute('data-cage'));
    expect(left === third.id, `Ctrl+Shift+Enter left focus on ${left}, not on the picked chip`);
    await page.click(`[data-cage="${vega.id}"]`);
    expect(await state(page, 'live'), 'the second cage did not connect again');
    await run(page, 'echo up-$((1+2))');
    expect(await shows(page, /up-3/), 'no output from the second cage');
    docker('kill', vega.container);
    expect(await state(page, 'ended'), 'the page did not close when the container was killed outside HQ');
    expect(await eventually(() => entering(vega.container) === 0), 'a process still enters the killed cage');

    expect(wrote.length === 0, `the page wrote over HTTP: ${wrote}`);
    const kept = holding(hq.home, SECRET);
    expect(kept.length === 0, `what was typed is kept in ${kept}`);
    await ctx.close();
    return compare;
  } finally {
    await hq.stop();
    rmSync(dir, { recursive: true, force: true });
  }
};

/** @param {import('playwright').Browser} browser */
export const runTerminalLane = async (browser) => {
  /** @type {string[]} */
  const problems = [];
  const expect = (/** @type {boolean} */ holds, /** @type {string} */ what) => {
    if (!holds) problems.push(what);
  };
  /** @type {string[]} */
  const notes = [];
  mkdirSync(OUT, { recursive: true });
  let compare = { ok: false, note: 'not run' };
  // A step that throws is one more problem, so the findings before it are still named.
  try {
    compare = await lane(browser, expect, notes);
  } catch (error) {
    problems.push(String(error instanceof Error ? error.message : error).split('\n')[0] ?? '');
  }
  return {
    ok: problems.length === 0,
    compare,
    note:
      problems.length === 0
        ? `typed in a worker's terminal and read the cage's own answer; it closed on exit, on a released cage and on a killed container, and left no process behind. Screenshots in ${OUT}${notes.map((note) => `. Note: ${note}`).join('')}`
        : problems.join('; '),
  };
};

if (import.meta.main) {
  const browser = await launch();
  try {
    const verdict = await runTerminalLane(browser);
    console.log(`${verdict.ok ? 'PASS' : 'FAIL'} terminal lane: ${verdict.note}`);
    console.log(`${verdict.compare.ok ? 'PASS' : 'FAIL'} terminal artboard compare: ${verdict.compare.note}`);
    process.exitCode = verdict.ok && verdict.compare.ok ? 0 : 1;
  } finally {
    await browser.close();
  }
}
