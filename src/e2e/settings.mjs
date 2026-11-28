import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pidAlive, readRuntime } from '../../server/config.ts';
import { artboardSpec, canvasCompare } from './canvas-compare.mjs';
import { checkAxe, checkContrast, checkKeys, checkMotion, screenGates } from './gates.mjs';
import { change, freePort, green, human, launch, OUT, ROOT, review, sha } from './harness.mjs';

/**
 * The language of one person, through `agent-works open --no-open` and clicks. The person has a temp HOME, so the
 * real `~/.agent-works` is never touched, and two factories on one HQ. No demo and no cage: no setting here needs one.
 */

const BIN = join(ROOT, 'bin', 'agent-works.ts');
const THAI = /[฀-๿]/;

const artboard = (/** @type {string} */ name) =>
  artboardSpec({ name, dir: join(ROOT, 'docs', 'review', 'P3-20'), minEntries: 6 });

const startPerson = () => {
  const root = mkdtempSync(join(tmpdir(), 'aw-set-'));
  const home = join(root, 'user');
  mkdirSync(home);
  const state = join(home, '.agent-works');
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, HOME: home, USERPROFILE: home, LANG: 'th_TH.UTF-8', LC_ALL: '', LC_MESSAGES: '' };
  delete env.AGENT_WORKS_HOME;
  const repo = (/** @type {string} */ name) => {
    const dir = join(root, name);
    mkdirSync(dir);
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir, timeout: 20_000 });
    return dir;
  };
  const cli = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => {
    const res = spawnSync(process.execPath, [BIN, ...args], { cwd, env, encoding: 'utf8', timeout: 60_000 });
    if (res.status !== 0) throw new Error(`agent-works ${args.join(' ')} exited ${res.status}: ${res.stderr}`);
    return res.stdout;
  };
  /** A new port for each new HQ, so the browser cannot reuse anything of the one that stopped. */
  const open = async (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => {
    const pid = readRuntime(state)?.pid;
    const port = pid !== undefined && pidAlive(pid) ? [] : ['--port', String(await freePort())];
    const out = cli(cwd, 'open', '--no-open', ...port, ...args);
    const url = /http:\/\/127\.0\.0\.1:\d+/.exec(out)?.[0];
    if (url === undefined) throw new Error(`no URL in: ${out}`);
    return url;
  };
  const config = () => {
    const path = join(state, 'config.json');
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
  };
  const cleanup = () => {
    const pid = readRuntime(state)?.pid;
    if (pid !== undefined && pidAlive(pid)) process.kill(pid, 'SIGKILL');
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  process.on('exit', cleanup);
  return { repo, cli, open, config, state, cleanup };
};

const stampTwoBoxes = async (/** @type {string} */ url) => {
  const post = async (/** @type {unknown} */ event) => {
    const res = await fetch(`${url}/api/events`, { method: 'POST', body: JSON.stringify(event) });
    if (!res.ok) throw new Error(`POST /api/events ${res.status} ${await res.text()}`);
  };
  const snapshot = async () => (await fetch(`${url}/api/snapshot`)).json();
  for (const worker of ['nova', 'vega', 'orion', 'lyra']) await post(human('add_worker', { worker }));
  for (const [task, number, author, seed, verdict] of /** @type {const} */ ([
    ['alpha/one', 1, 'nova', 'a', 'changes'],
    ['beta/two', 2, 'orion', 'b', 'approve'],
  ])) {
    await post(human('order', { task, shipment: null }));
    await post(human('hire', { task, worker: author }));
    await post(change(task, number, author, sha(seed), 'open', 1000 + number));
    await post(green(sha(seed), 1010 + number));
    const { reviewer } = (await snapshot()).state.boxes[task];
    await post(review(number, reviewer, verdict, sha(seed), 1020 + number));
  }
  await post(change('beta/two', 2, 'orion', sha('b'), 'merged', 1100));
};

const floorText = (/** @type {import('playwright').Page} */ page) =>
  page.evaluate(() => ({
    lang: document.documentElement.lang,
    settings: document.querySelector('[data-testid="open-settings"]')?.textContent ?? '',
    hud: [...document.querySelectorAll('header.hud, aside.hud')].map((node) => node.textContent).join(' '),
    scene: [...document.querySelectorAll('.scene svg text')].map((node) => node.textContent ?? '').join(' '),
  }));

/** @param {import('playwright').Browser} browser */
export const runSettingsLane = async (browser) => {
  /** @type {string[]} */
  const problems = [];
  const expect = (/** @type {boolean} */ holds, /** @type {string} */ what) => {
    if (!holds) problems.push(what);
  };
  mkdirSync(OUT, { recursive: true });
  const person = startPerson();
  /** @type {{ ok: boolean, note: string }[]} */
  const compares = [];
  const newPage = async () =>
    (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' })).newPage();
  const shot = (/** @type {import('playwright').Page} */ page, /** @type {string} */ name) =>
    page.screenshot({ path: join(OUT, `settings-${name}.png`), fullPage: true });
  const saved = async (/** @type {unknown} */ wanted, /** @type {string} */ when) => {
    const deadline = Date.now() + 5000;
    while (JSON.stringify(person.config()) !== JSON.stringify(wanted) && Date.now() < deadline) await sleep(50);
    expect(
      JSON.stringify(person.config()) === JSON.stringify(wanted),
      `${when}: config.json is ${JSON.stringify(person.config())}, not ${JSON.stringify(wanted)}`,
    );
  };
  try {
    const [one, two] = [person.repo('one'), person.repo('two')];
    const first = await person.open(one);
    const page = await newPage();
    await page.goto(first);
    await page.waitForSelector('[data-testid=rev]');
    expect((await floorText(page)).lang === 'th', 'first run on a th_TH computer with an en-US browser is not Thai');
    expect(person.config() === null, 'the first run saved a language nobody chose');

    person.cli(one, 'stop');
    const url = await person.open(one, '--lang', 'en');
    await saved({ lang: 'en' }, 'after --lang en');
    await stampTwoBoxes(url);
    await page.goto(url);
    await page.waitForSelector('[data-worker=lyra]');
    await page.waitForFunction(() => document.querySelector('.scene svg')?.textContent?.includes('SHIPPED'));
    const english = await floorText(page);
    expect(english.lang === 'en' && english.settings === 'Settings', `--lang en shows ${english.settings}`);

    await page.evaluate(() => {
      globalThis.__marker = 1;
    });
    await page.click('[data-testid=open-settings]');
    await page.waitForSelector('[data-testid=agent-lang]:enabled');
    const nav = await page.$$eval('.set-nav > *', (nodes) =>
      nodes.map(
        (node) => `${node.localName}:${node.getAttribute('data-section')}:${node.getAttribute('aria-current')}`,
      ),
    );
    expect(
      nav.join() === 'a:project:page,span:sandbox:null,span:workflow:null,span:lines:null',
      `the section nav is ${nav}`,
    );
    for (const later of ['sandbox', 'workflow', 'lines']) await page.click(`.set-nav [data-section=${later}]`);
    expect((await page.locator('[data-testid=drawer-settings]').count()) === 1, 'a section not built did something');
    expect(page.url() === `${url}/`, `a section not built navigated to ${page.url()}`);
    const gate = async (/** @type {string} */ label) => {
      for (const check of [checkAxe, checkContrast, checkKeys]) problems.push(...(await check(page, label)).problems);
    };
    await gate('settings drawer/en');
    await shot(page, 'drawer-en');

    await page.focus('[data-testid=lang-th]');
    await page.keyboard.press('Enter');
    await saved({ lang: 'th' }, 'after pressing TH');
    const thai = await floorText(page);
    expect(thai.lang === 'th' && thai.settings === 'ตั้งค่า', `after TH the HUD button reads ${thai.settings}`);
    expect(thai.hud !== english.hud && THAI.test(thai.hud), 'the HUD did not change');
    expect(
      thai.scene.includes('SHIPPED') && thai.scene.includes('CHANGES') && !THAI.test(thai.scene),
      `the stamps and floor art are not English: ${thai.scene}`,
    );
    expect((await page.evaluate(() => globalThis.__marker)) === 1, 'switching language reloaded the page');
    expect(
      THAI.test((await page.textContent('.set-preview')) ?? '') &&
        (await page.getAttribute('[data-testid=lang-th]', 'aria-pressed')) === 'true',
      'the drawer did not follow the switch',
    );
    await gate('settings drawer/th');
    await shot(page, 'drawer-th');

    await page.selectOption('[data-testid=agent-lang]', 'th');
    await saved({ lang: 'th', agentLang: 'th' }, 'after choosing Thai agents');
    await page.selectOption('[data-testid=agent-lang]', 'en');
    await saved({ lang: 'th', agentLang: 'en' }, 'after choosing English agents');
    await page.selectOption('[data-testid=agent-lang]', 'th');
    await saved({ lang: 'th', agentLang: 'th' }, 'after choosing Thai agents again');

    await page.click('[data-testid=drawer-settings] > .row button');
    expect((await page.locator('[data-testid=drawer-settings]').count()) === 0, 'the close button left the drawer');
    await page.click('[data-testid=open-settings]');
    await page.keyboard.press('Escape');
    expect((await page.locator('[data-testid=drawer-settings]').count()) === 0, 'Escape left the drawer');
    await page.reload();
    await page.waitForSelector('[data-worker=lyra]');
    expect((await floorText(page)).lang === 'th', 'Thai was lost on reload');
    expect(
      (await page.evaluate(() => localStorage.length)) === 0,
      'the page still keeps something in the browser storage',
    );

    const second = await person.open(two);
    expect(second === url, `the second factory did not reuse HQ: ${second}`);
    const other = await newPage();
    await other.goto(second);
    await other.waitForSelector('[data-testid=rev]');
    const factories = (await (await fetch(`${url}/api/snapshot`)).json()).registry.factories;
    expect(factories.length === 2, `${factories.length} factories, not 2`);
    expect((await floorText(other)).lang === 'th', 'another browser and factory does not see Thai');
    for (const factory of [one, two])
      expect(readdirSync(factory).join() === '.git', `${factory} holds ${readdirSync(factory)}`);

    await other.goto(`${url}/?lang=en`);
    await other.waitForSelector('[data-testid=rev]');
    expect((await floorText(other)).lang === 'en', '?lang=en did not override');
    await saved({ lang: 'th', agentLang: 'th' }, 'after ?lang=en, which must not save');

    await other.goto(`${url}/#/settings`);
    await other.waitForSelector('[data-testid=agent-lang]:enabled');
    expect((await other.inputValue('[data-testid=agent-lang]')) === 'th', 'the settings page lost the agent language');
    await shot(other, 'page-th');
    await other.click('.set-nav a[data-section=project]');
    expect(other.url() === `${url}/#/settings`, `the Project link went to ${other.url()}`);
    await other.click('.set-close');
    await other.waitForSelector('[data-testid=open-settings]');

    await other.route('**/api/settings', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 500, body: '{}' }) : route.continue(),
    );
    await other.click('[data-testid=open-settings]');
    await other.click('[data-testid=lang-en]');
    await other.waitForSelector('.set-failure');
    expect(
      (await other.textContent('.set-failure')) === 'Not saved. HQ did not take the change.',
      'a refused save is not reported',
    );
    await saved({ lang: 'th', agentLang: 'th' }, 'after a refused save');
    await other.unroute('**/api/settings');
    await other.click('[data-testid=lang-en]');
    await other.waitForSelector('.set-failure', { state: 'detached' });
    await saved({ lang: 'en', agentLang: 'th' }, 'after the retry');

    await other.route('**/api/settings', (route) => route.fulfill({ status: 500, body: '{}' }));
    await other.reload();
    await other.waitForSelector('[data-testid=open-settings]');
    await other.click('[data-testid=open-settings]');
    await other.waitForSelector('.set-failure');
    expect(await other.isDisabled('[data-testid=agent-lang]'), 'the agent language is editable without HQ settings');
    await other.context().close();

    const verdict = await screenGates({ browser, url, screen: 'settings' });
    expect(verdict.ok, `screen gates on #/settings: ${verdict.problems.join('; ')}`);
    const calm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const still = await calm.newPage();
    await still.goto(`${url}/?lang=en`);
    await still.click('[data-testid=open-settings]');
    await sleep(800);
    problems.push(...(await checkMotion(still, 'settings drawer/reduced-motion')).problems);
    await calm.close();

    const compare = await newPage();
    await compare.goto(`${url}/?lang=en#/settings`);
    await compare.waitForSelector('[data-testid=agent-lang]:enabled');
    await compare.selectOption('[data-testid=agent-lang]', 'en');
    for (const name of ['Settings-Project', 'Settings']) {
      const result = await canvasCompare(browser, compare, { inventory: {}, text: '' }, artboard(name));
      compares.push({ ok: result.ok, note: `${name}: ${result.note}` });
    }
    await compare.context().close();
    await page.context().close();
    person.cli(one, 'stop');
  } catch (error) {
    // What was already found wrong says more than the timeout it led to, so both are reported.
    problems.push(String(/** @type {Error} */ (error).message).split('\n')[0] ?? 'crashed');
  } finally {
    person.cleanup();
    process.off('exit', person.cleanup);
  }
  return {
    ok: problems.length === 0,
    compares: compares.length === 0 ? [{ ok: false, note: 'not run' }] : compares,
    note:
      problems.length === 0
        ? `first run Thai from the OS locale with nothing saved; --lang en saved; TH by keyboard changed the HUD with no reload while SHIPPED and CHANGES stayed English; the choice reached config.json, a reload, a second factory and another browser; ?lang saved nothing; refused and failed requests are reported; gates pass on the drawer and the page. Screenshots in ${OUT}`
        : problems.join('; '),
  };
};

if (import.meta.main) {
  const browser = await launch();
  try {
    const verdict = await runSettingsLane(browser).catch((error) => ({
      ok: false,
      note: String(error.stack ?? error),
      compares: [{ ok: false, note: 'not run' }],
    }));
    console.log(`${verdict.ok ? 'PASS' : 'FAIL'} settings lane: ${verdict.note}`);
    for (const compare of verdict.compares)
      console.log(`${compare.ok ? 'PASS' : 'FAIL'} settings artboard compare: ${compare.note}`);
    process.exitCode = verdict.ok && verdict.compares.every((compare) => compare.ok) ? 0 : 1;
  } finally {
    await browser.close();
  }
}
