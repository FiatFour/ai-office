// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the strings are source text being mutated
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DRIVER = 'server/test/sandbox/driver.test.ts';
const RELEASE = 'server/test/sandbox/release.test.ts';
const EXPORT = 'server/test/sandbox/export.test.ts';
const REGISTRY = 'server/test/registry.test.ts';
const ATOMIC = 'server/test/atomic.test.ts';
const STORE = 'server/test/store.test.ts';
const HQ = 'server/test/hq.test.ts';
const CLI = 'server/test/cli.test.ts';
const CONFIG = 'server/test/config.test.ts';
const SETTINGS = 'server/test/settings.test.ts';
const TERMINAL = ['server/test/terminal.test.ts'];
const LOCKRACE = 'server/test/lockrace.test.ts';

/** @type {Array<{ name: string, claim: string, edits: Array<[file: string, find: string, replace: string]>, tests: string[], survives?: boolean, env?: Record<string, string | undefined> }>} */
const MUTANTS = [
  {
    name: 'prune-live-head',
    claim: 'the head a change has now is never pruned',
    edits: [['server/store/prune.ts', 'return !superseded.has(sha) || live.has(sha);', 'return !superseded.has(sha);']],
    tests: ['server/test/store.test.ts'],
  },
  {
    name: 'prune-never',
    claim: 'facts of a replaced head are pruned',
    edits: [['server/store/prune.ts', 'if (superseded.size === 0) return state;', 'return state;']],
    tests: ['server/test/store.test.ts'],
  },
  {
    name: 'hq-any-host',
    claim: 'a foreign Host header is refused',
    edits: [['server/hq.ts', "if (!allowedHosts().has(req.headers.host ?? '')) return false;", '']],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'hq-any-origin',
    claim: 'a foreign Origin header is refused',
    edits: [
      ['server/hq.ts', 'return origin === undefined || origin === `http://${req.headers.host}`;', 'return true;'],
    ],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'event-no-host-time',
    claim: 'a change fact without host time is refused',
    edits: [
      [
        'server/events.ts',
        "headSha: str(o, 'headSha'),\n  at: num(o, 'at'),\n});",
        "headSha: str(o, 'headSha'),\n  at: 0,\n});",
      ],
    ],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'hq-no-rev-on-registry',
    claim: 'each registry change raises the pushed revision',
    edits: [['server/hq.ts', 'if (created) ledger.bump();', '']],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'registry-repo-per-factory',
    claim: 'one repo shared by two factories keeps one entry',
    edits: [['server/registry.ts', ': repoIdFrom(remote, real);', ': repoIdFrom(remote, real) + factory.id;']],
    tests: ['server/test/registry.test.ts'],
  },
  {
    name: 'doctor-exit-zero',
    claim: 'doctor exits 1 on a FAIL',
    edits: [['server/preflight/checks.ts', 'canStart(checks) ? 0 : 1', 'canStart(checks) ? 0 : 0']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'doctor-rootful-passes',
    claim: 'rootful podman fails the doctor',
    edits: [['server/preflight/checks.ts', "usable.name === 'podman' && usable.info?.rootless !== true", 'false']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'cage-not-hardened',
    claim: 'the cage runs with all caps dropped, no-new-privileges and a read-only root',
    edits: [['server/sandbox/container.ts', 'firewall.internal,\n        ...hardenedArgs(),', 'firewall.internal,']],
    tests: [DRIVER],
  },
  {
    name: 'cage-root-user',
    claim: 'the cage runs as the host user',
    edits: [['server/sandbox/container.ts', "'4g',\n        ...(await this.user()),", "'4g',"]],
    tests: [DRIVER],
  },
  {
    name: 'network-not-internal',
    claim: 'the cage network has no route out',
    edits: [['server/sandbox/firewall.ts', "'--internal', ...harden,", '...harden,']],
    tests: [DRIVER],
  },
  {
    name: 'network-keeps-host-gateway',
    claim: 'a cage cannot reach a host service through the bridge gateway',
    edits: [
      [
        'server/sandbox/firewall.ts',
        "const harden = engine.name === 'docker' ? ['-o', 'com.docker.network.bridge.inhibit_ipv4=true'] : [];",
        'const harden: string[] = [];',
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'proxy-allows-all',
    claim: 'the proxy denies a host that is not on the allowlist',
    edits: [
      [
        'server/sandbox/proxy/node-proxy.mjs',
        'if (target === null || !isAllowed(rules, target.host, target.port)) {',
        'if (target === null) {',
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'export-keeps-secrets',
    claim: 'a tracked .env never reaches the cage (the contained scan refuses it)',
    edits: [
      ['server/sandbox/export.ts', 'for (const path of removed) rmSync(path, { recursive: true, force: true });', ''],
    ],
    tests: [DRIVER],
  },
  {
    name: 'export-keeps-secrets-and-scan-off',
    claim: 'a tracked .env never reaches the cage (the canary grep sees it)',
    edits: [
      ['server/sandbox/export.ts', 'for (const path of removed) rmSync(path, { recursive: true, force: true });', ''],
      ['server/sandbox/container.ts', 'if (!scan.clean) throw new CageError', 'if (false) throw new CageError'],
    ],
    tests: [DRIVER],
  },
  {
    name: 'scan-off-alone',
    claim: 'the contained scan is a second layer, invisible while sanitising works',
    edits: [['server/sandbox/container.ts', 'if (!scan.clean) throw new CageError', 'if (false) throw new CageError']],
    tests: [DRIVER],
    survives: true,
  },
  {
    name: 'throwaway-has-network',
    claim: 'the throwaway container has no network',
    edits: [['server/sandbox/container.ts', "'--network',\n        'none',", "'--network',\n        'bridge',"]],
    tests: [DRIVER],
  },
  {
    name: 'mask-first-only',
    claim: 'every protected file is removed from the export, not the first one found',
    edits: [
      [
        'server/sandbox/export.ts',
        "findProtected(dest, { home: '/nonexistent', cwd: dest })",
        "findProtected(dest, { home: '/nonexistent', cwd: dest }, 1)",
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'scan-unparseable-is-clean',
    claim: 'a scan that cannot be read fails closed',
    edits: [
      [
        'server/sandbox/export.ts',
        '      clean: false,\n      issues: [`the contained scan failed',
        '      clean: true,\n      issues: [`the contained scan failed',
      ],
    ],
    tests: [EXPORT],
  },
  {
    name: 'export-on-host',
    claim: 'the source is never read by host git, so a smudge filter in it cannot run on the host',
    edits: [
      [
        'server/sandbox/export.ts',
        '  const archived = await throwaway(',
        "  await new Promise<void>((done) => { execFile('git', ['-C', source, 'archive', '--format=tar', '-o', `${dest}.tar`, 'HEAD'], () => done()); });\n  const archived = await throwaway(",
      ],
      [
        'server/sandbox/export.ts',
        'import { mkdirSync,',
        "import { execFile } from 'node:child_process';\nimport { mkdirSync,",
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'cage-source-not-refused',
    claim: 'a cage workdir is never an export source',
    edits: [['server/sandbox/container.ts', 'if (insideCage(this.home, spec.source))', 'if (false)']],
    tests: [DRIVER],
  },
  {
    name: 'cage-cwd-not-refused',
    claim: 'the CLI does not run from inside a cage',
    edits: [['server/cli.ts', 'if (insideCage(home, path))', 'if (false)']],
    tests: [CLI],
  },
  {
    name: 'home-slug-only',
    claim: 'two worker names that slug alike get different homes',
    edits: [
      [
        'server/sandbox/container.ts',
        "return `${slug(worker) || 'worker'}-${createHash('sha256').update(worker).digest('hex').slice(0, 24)}`;",
        'return slug(worker);',
      ],
    ],
    tests: [EXPORT],
  },
  {
    name: 'registry-no-realpath',
    claim: 'a symlinked path is the same factory and the same clone',
    edits: [['server/registry.ts', 'caseKey(realpathSync.native(resolve(path)))', 'caseKey(resolve(path))']],
    tests: [REGISTRY],
  },
  {
    name: 'registry-new-path-overwrites-shared',
    claim: 'a second clone of a shared repo does not replace the first clone path',
    edits: [['server/registry.ts', 'const repo = existing ?? {', 'const repo = {']],
    tests: [REGISTRY],
  },
  {
    name: 'registry-same-clone-two-ids',
    claim: 'one clone keeps one id with and without a remote',
    edits: [
      [
        'server/registry.ts',
        'const known = Object.values(this.repos).find(',
        'const known = undefined as RepoEntry | undefined; void Object.values(this.repos).find(',
      ],
    ],
    tests: [REGISTRY],
  },
  {
    name: 'atomic-no-rename',
    claim: 'a state file is replaced by rename, never rewritten in place',
    edits: [['server/store/atomic.ts', 'const temp = `${path}.${process.pid}.tmp`;', 'const temp = path;']],
    tests: [ATOMIC],
  },
  {
    name: 'atomic-no-fsync',
    claim: 'the new file is synced before the rename',
    edits: [['server/store/atomic.ts', '    writeSync(fd, data);\n    fsyncSync(fd);', '    writeSync(fd, data);']],
    tests: [ATOMIC],
  },
  {
    name: 'atomic-no-dirsync',
    claim: 'the directory is synced after the rename',
    edits: [['server/store/atomic.ts', '      syncDirectory(dirname(path));\n', '']],
    tests: [ATOMIC],
  },
  {
    name: 'store-sync-off',
    claim: 'every SQLite commit is synced to disk',
    edits: [['server/store/store.ts', "'PRAGMA synchronous = FULL'", "'PRAGMA synchronous = OFF'"]],
    tests: [STORE],
  },
  {
    name: 'store-journal-delete',
    claim: 'SQLite commits through the write-ahead log',
    edits: [['server/store/store.ts', "'PRAGMA journal_mode = WAL'", "'PRAGMA journal_mode = DELETE'"]],
    tests: [STORE],
  },
  {
    name: 'store-no-checksum',
    claim: 'a changed event body is detected',
    edits: [['server/store/store.ts', 'if (sumOf(seq, body) !== row.sum) throw', 'if (false) throw']],
    tests: [STORE],
  },
  {
    name: 'store-no-gap-check',
    claim: 'a missing event is detected',
    edits: [
      ['server/store/store.ts', 'if (n > 0 && (Number(span?.low) !== 1 || Number(span?.high) !== n))', 'if (false)'],
    ],
    tests: [STORE],
  },
  {
    name: 'store-no-transaction',
    claim: 'an event and the state it produced are written together or not at all',
    edits: [
      ['server/store/store.ts', "this.db.exec('BEGIN IMMEDIATE');", ''],
      ['server/store/store.ts', "this.db.exec('COMMIT');", ''],
      ['server/store/store.ts', "this.db.exec('ROLLBACK');", ''],
    ],
    tests: [STORE],
  },
  {
    name: 'prune-keeps-none-closed',
    claim: 'closed commands are trimmed to the newest 200',
    edits: [['server/ledger.ts', 'const DONE_KEPT = 200;', 'const DONE_KEPT = 0;']],
    tests: [STORE],
  },
  {
    name: 'ws-no-push-on-repo',
    claim: 'a registered repo is pushed to the dashboard',
    edits: [['server/hq.ts', 'if (changed) ledger.bump();\n      push();', 'if (changed) ledger.bump();']],
    tests: [HQ],
  },
  {
    name: 'hq-bind-all',
    claim: 'HQ listens on loopback only',
    edits: [['server/hq.ts', "options.host ?? '127.0.0.1'", "options.host ?? '0.0.0.0'"]],
    tests: [HQ],
  },
  {
    name: 'hq-host-any-port',
    claim: 'a Host header must name the port HQ is bound to',
    edits: [
      [
        'server/hq.ts',
        "if (!allowedHosts().has(req.headers.host ?? '')) return false;",
        "if (!/^(127\\.0\\.0\\.1|localhost|\\[::1\\])(:\\d+)?$/.test(req.headers.host ?? '')) return false;",
      ],
    ],
    tests: [HQ],
  },
  {
    name: 'cli-other-hq-unnamed',
    claim: 'a port held by another HQ is named as such',
    edits: [['server/cli.ts', "if (state.state === 'hq') {", 'if (false as boolean) {']],
    tests: [CLI],
  },

  {
    name: 'exp-src-mount-writable',
    claim: 'the source is mounted read-only in the export container',
    edits: [['server/sandbox/export.ts', "...mount(source, '/src', true)", "...mount(source, '/src')"]],
    tests: [EXPORT],
  },
  {
    name: 'exp-archive-failure-ignored',
    claim: 'a failed contained git archive fails the export',
    edits: [['server/sandbox/export.ts', '; test ! -e /tmp/archive-failed', '']],
    tests: [DRIVER],
  },
  {
    name: 'exp-throwaway-not-hardened',
    claim: 'the throwaway drops caps, is read-only and has no-new-privileges',
    edits: [['server/sandbox/container.ts', "'none',\n        ...hardenedArgs(),", "'none',"]],
    tests: [DRIVER],
  },
  {
    name: 'exp-throwaway-runs-as-root',
    claim: 'the throwaway runs as the host uid, not root',
    edits: [['server/sandbox/container.ts', "'2g',\n        ...(await this.user()),", "'2g',"]],
    tests: [DRIVER],
  },
  {
    name: 'refuse-no-homes',
    claim: 'a source under homes/ is refused',
    edits: [['server/config.ts', "['cages', 'homes'].map", "['cages'].map"]],
    tests: [CONFIG],
  },
  {
    name: 'refuse-root-itself-allowed',
    claim: 'the cages dir itself is refused (the identity check also refuses it, so the name check is a second layer)',
    edits: [
      [
        'server/config.ts',
        "return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));",
        "return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);",
      ],
    ],
    tests: [CONFIG],
    survives: true,
  },
  {
    name: 'refuse-no-realpath',
    claim: 'a link into a cage is refused',
    edits: [['server/config.ts', '    real = nativeReal(path);', '    real = path;']],
    tests: [CONFIG],
  },
  {
    name: 'refuse-case-sensitive',
    claim: 'another spelling of a cage path is refused on a case-insensitive disk',
    edits: [['server/config.ts', 'if (rootIds.size === 0) return false;', 'return false;']],
    tests: [CONFIG],
    env: { TMPDIR: process.env.AW_CASE_TMPDIR },
  },
  {
    name: 'settings-per-factory-path',
    claim: 'the choice does not depend on the folder the command came from',
    edits: [
      [
        'server/config.ts',
        "const path = join(home, 'config.json');",
        "const path = join(process.cwd(), 'config.json');",
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'settings-flag-saved-in-factory',
    claim: '--lang is saved for the person, not in the factory',
    edits: [['server/cli.ts', 'userSettings(home, env).save(chosen);', 'userSettings(cwd, env).save(chosen);']],
    tests: [SETTINGS],
  },
  {
    name: 'settings-saved-ignored',
    claim: 'the saved language wins over the OS locale',
    edits: [
      [
        'server/config.ts',
        'lang: isLang(saved.lang) ? saved.lang : langFromLocale(osLocale(env)),',
        'lang: langFromLocale(osLocale(env)),',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'settings-first-run-english',
    claim: 'the first run follows the OS locale',
    edits: [['server/config.ts', ': langFromLocale(osLocale(env)),', ": 'en',"]],
    tests: [SETTINGS],
  },
  {
    name: 'settings-agent-lang-forgotten',
    claim: 'the saved agent language is read back',
    edits: [['server/config.ts', "agentLang: isLang(saved.agentLang) ? saved.agentLang : 'en',", "agentLang: 'en',"]],
    tests: [SETTINGS],
  },
  {
    name: 'settings-lang-over-lc-all',
    claim: 'LC_ALL outranks LANG',
    edits: [['server/config.ts', '[env.LC_ALL, env.LC_MESSAGES, env.LANG]', '[env.LANG, env.LC_MESSAGES, env.LC_ALL]']],
    tests: [SETTINGS],
  },
  {
    name: 'settings-c-is-a-locale',
    claim: 'C and POSIX name no locale',
    edits: [
      [
        'server/config.ts',
        'return posix === undefined || /^(C|POSIX)(\\.|$)/.test(posix) ? runtime() : posix;',
        'return posix ?? runtime();',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'settings-other-keys-dropped',
    claim: 'a save keeps the keys it does not set',
    edits: [['server/config.ts', '{ ...readJson(path), ...patch }', 'patch']],
    tests: [SETTINGS],
  },
  {
    name: 'settings-broken-file-throws',
    claim: 'a broken config.json reads as nothing chosen',
    edits: [
      [
        'server/config.ts',
        "if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === 'ENOENT') return {};",
        "if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};",
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'settings-any-value',
    claim: 'only en and th are accepted',
    edits: [['server/config.ts', 'if (!isLang(value)) throw new InvalidSettings(`${key} must be en or th`);', '']],
    tests: [SETTINGS],
  },
  {
    name: 'settings-any-key',
    claim: 'only the two settings are accepted',
    edits: [
      [
        'server/config.ts',
        "if (key !== 'lang' && key !== 'agentLang') throw new InvalidSettings(`${key} is not a setting`);",
        '',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'settings-session-writes',
    claim: 'a session change writes no file',
    edits: [
      [
        'server/config.ts',
        '      over = { ...over, ...patch };\n',
        '      base.save(patch);\n      over = { ...over, ...patch };\n',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'hq-settings-behind-read-only',
    claim: 'a read-only HQ still takes a session language',
    edits: [
      [
        'server/hq.ts',
        "if (method === 'POST' && url.pathname === '/api/settings')",
        "if (options.readOnly === undefined && method === 'POST' && url.pathname === '/api/settings')",
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'hq-bad-settings-500',
    claim: 'a bad settings body is a 400',
    edits: [['server/hq.ts', '              error instanceof InvalidSettings ||\n', '']],
    tests: [SETTINGS],
  },
  {
    name: 'cli-demo-saves-settings',
    claim: 'the demo writes no settings file',
    edits: [
      [
        'server/cli.ts',
        'const settings = sessionSettings(userSettings(home, env), chosen);',
        'const settings = userSettings(home, env);\n    settings.save(chosen);',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'cli-demo-forgets-the-person',
    claim: 'the demo shows the language of the person',
    edits: [
      ['server/cli.ts', '      readOnly: DEMO_READ_ONLY,\n      settings,\n', '      readOnly: DEMO_READ_ONLY,\n'],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'cli-lang-any-value',
    claim: '--lang takes only th or en',
    edits: [
      [
        'server/cli.ts',
        "if (!isLang(flag)) throw new CliError('--lang takes th or en', 2);",
        'if (!isLang(flag)) return undefined;',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'cli-lang-any-command',
    claim: '--lang is refused by a command that does not open HQ',
    edits: [
      [
        'server/cli.ts',
        "if (command !== 'open' && command !== 'serve') throw new CliError('--lang works with open, serve and --demo', 2);",
        '',
      ],
    ],
    tests: [SETTINGS],
  },
  {
    name: 'cli-addrepo-path-unchecked',
    claim: 'add-repo refuses a path inside a cage',
    edits: [
      [
        'server/cli.ts',
        'const path = notCage(realpathSync(resolve(cwd, target)));',
        'const path = realpathSync(resolve(cwd, target));',
      ],
    ],
    tests: [CLI],
  },
  {
    name: 'reg-addrepo-no-realpath',
    claim: 'a repo added through a link is the same repo, named by its real path',
    edits: [
      ['server/registry.ts', 'const real = realpathSync(resolve(spec.path));', 'const real = resolve(spec.path);'],
    ],
    tests: [REGISTRY],
  },
  {
    name: 'reg-id-default-port-kept',
    claim: 'a default port does not change the repo id',
    edits: [['server/registry.ts', "'ssh:': '22',", "'ssh:': '0',"]],
    tests: [REGISTRY],
  },
  {
    name: 'reg-id-local-origin-fails',
    claim: 'a local-path origin does not make the add fail',
    edits: [
      [
        'server/registry.ts',
        'return localRemoteId(text, path);',
        'throw new RegistryError(`cannot read the remote ${remote}`);',
      ],
    ],
    tests: [REGISTRY],
  },
  {
    name: 'home-hash-1-hex',
    claim: 'home names are injective in practice (hash 24 hex)',
    edits: [['server/sandbox/container.ts', ".digest('hex').slice(0, 24)", ".digest('hex').slice(0, 1)"]],
    tests: [EXPORT],
  },
  {
    name: 'store-no-missing-state-check',
    claim: 'a log without a state row is refused, never reset',
    edits: [['server/store/store.ts', 'if (saved === null && n > 0) throw', 'if (false) throw']],
    tests: [STORE],
  },
  {
    name: 'store-begin-deferred',
    claim: 'writes take the write lock up front (BEGIN IMMEDIATE)',
    edits: [['server/store/store.ts', "this.db.exec('BEGIN IMMEDIATE');", "this.db.exec('BEGIN');"]],
    tests: [STORE],
  },
  {
    name: 'store-sum-ignores-seq',
    claim: 'the checksum covers the seq, so renumbering is caught',
    edits: [['server/store/store.ts', 'update(`${seq}\\n${body}`)', 'update(body)']],
    tests: [STORE],
  },
  {
    name: 'store-state-sum-unchecked',
    claim: 'an edited state row is refused',
    edits: [
      ['server/store/store.ts', 'if (saved !== null && saved.sum !==', 'if (false && saved !== null && saved.sum !=='],
    ],
    tests: [STORE],
  },
  {
    name: 'store-state-sum-ignores-log',
    claim: 'the state checksum is bound to the last event of the log',
    edits: [['server/store/store.ts', 'update(`${eventSeq}\\n${lastEventSum}\\n${body}`)', 'update(body)']],
    tests: [STORE],
  },
  {
    name: 'lock-no-exclusive',
    claim: 'the state directory is locked through SQLite, so two processes cannot both open it',
    edits: [['server/store/store.ts', "'PRAGMA locking_mode = EXCLUSIVE'", "'PRAGMA locking_mode = NORMAL'"]],
    tests: [LOCKRACE, STORE],
  },
  {
    name: 'lock-pidfile-sequence',
    claim: 'the old read-pid, unlink, create lock lets two processes open over one stale lock',
    edits: [
      [
        'server/store/store.ts',
        "db.exec('PRAGMA locking_mode = EXCLUSIVE');",
        `db.exec('PRAGMA locking_mode = NORMAL');
        for (;;) {
          try {
            writeFileSync(this.lockPath, String(process.pid), { flag: 'wx' });
            break;
          } catch {
            const owner = Number(readFileSync(this.lockPath, 'utf8'));
            let alive = false;
            try {
              process.kill(owner, 0);
              alive = owner !== process.pid;
            } catch {}
            if (alive) throw new StoreLockedError(owner);
            unlinkSync(this.lockPath);
          }
        }`,
      ],
    ],
    tests: [LOCKRACE],
  },
  {
    name: 'ledger-mark-not-durable',
    claim: 'an outbox ack is persisted',
    edits: [['server/ledger.ts', '    this.store.commit(next);\n', '']],
    tests: [STORE],
  },
  {
    name: 'outbox-failed-never-retried',
    claim: 'a failed command is offered again until it has used its attempts',
    edits: [
      [
        'server/ledger.ts',
        "(entry.status === 'pending' || entry.status === 'failed') && entry.attempts < MAX_ATTEMPTS;",
        "entry.status === 'pending' && entry.attempts < MAX_ATTEMPTS;",
      ],
    ],
    tests: [STORE, HQ],
  },
  {
    name: 'outbox-retry-unbounded',
    claim: 'a failed command stops being retried after its attempts and is then pruned',
    edits: [
      [
        'server/ledger.ts',
        "(entry.status === 'pending' || entry.status === 'failed') && entry.attempts < MAX_ATTEMPTS;",
        "entry.status === 'pending' || entry.status === 'failed';",
      ],
    ],
    tests: [STORE, HQ],
  },
  {
    name: 'store-no-state-seq-check',
    claim:
      'a state row behind or ahead of the log is refused (the state checksum also refuses it, this check gives the clearer message)',
    edits: [['server/store/store.ts', 'if (saved !== null && saved.persisted.eventSeq !== n)', 'if (false)']],
    tests: [STORE],
    survives: true,
  },
  {
    name: 'lock-stale-file-blocks',
    claim: 'a lock file left by a dead or reused pid blocks no one',
    edits: [
      [
        'server/store/store.ts',
        'this.held = true;\n        writeFileSync',
        'if (this.owner() !== null && this.owner() !== process.pid) throw new StoreLockedError(this.owner());\n        this.held = true;\n        writeFileSync',
      ],
    ],
    tests: [STORE],
  },
  {
    name: 'hq-no-drain-on-boot',
    claim: 'pending commands left by a crash run after restart',
    edits: [['server/hq.ts', '  void drain();\n  return { url', '  return { url']],
    tests: [HQ],
  },
  {
    name: 'ws-push-first-socket-only',
    claim: 'every open socket gets each push',
    edits: [
      [
        'server/hq.ts',
        'for (const socket of sockets) if (socket.readyState === WebSocket.OPEN) socket.send(message);',
        'for (const socket of sockets) { if (socket.readyState === WebSocket.OPEN) socket.send(message); break; }',
      ],
    ],
    tests: [HQ],
  },
  {
    name: 'ws-no-push-on-event',
    claim: 'an ingested event is pushed',
    edits: [
      [
        'server/hq.ts',
        'const { rev, commands } = ledger.ingest(parseEvent(await readBody(req)));\n      push();',
        'const { rev, commands } = ledger.ingest(parseEvent(await readBody(req)));',
      ],
    ],
    tests: [HQ],
  },
  {
    name: 'ws-upgrade-any-path',
    claim: 'only /api/ws upgrades',
    edits: [['server/hq.ts', "path !== '/api/ws'", "path === '/never'"]],
    tests: [HQ],
  },
  {
    name: 'cli-start-failure-shows-old-log',
    claim: 'a failed start shows this run, not the lines an earlier run left',
    edits: [['server/cli.ts', '.subarray(logStart)', '']],
    tests: [CLI],
  },
  {
    name: 'cli-lock-reason-hidden',
    claim: 'a start that finds another HQ prints the reason, not a stack trace',
    edits: [
      [
        'server/cli.ts',
        'if (error instanceof StoreLockedError || error instanceof StoreCorruptError)',
        'if (false as boolean)',
      ],
    ],
    tests: [CLI],
  },
  {
    name: 'preflight-fail-does-not-block',
    claim: 'a FAIL blocks start',
    edits: [['server/preflight/checks.ts', "!checks.some((c) => c.status === 'FAIL')", 'true']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-warn-blocks',
    claim: 'a WARN does not block start',
    edits: [
      [
        'server/preflight/checks.ts',
        "!checks.some((c) => c.status === 'FAIL')",
        "!checks.some((c) => c.status === 'FAIL' || c.status === 'WARN')",
      ],
    ],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-report-always-startable',
    claim: 'the report the screen reads carries the rule',
    edits: [['server/preflight/report.ts', 'canStart: canStart(checks),', 'canStart: true,']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-engine-asked-twice',
    claim: 'one run asks each engine each question once',
    edits: [['server/preflight/report.ts', 'return () => (asked ??= ask());', 'return () => ask();']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-stopped-engine-running',
    claim: 'an engine that does not answer info is not running',
    edits: [['server/preflight/report.ts', 'info.ok\n', 'true\n']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-missing-engine-listed',
    claim: 'an engine that is not installed is not listed',
    edits: [['server/preflight/report.ts', 'if ((await engines[name].version()) === null) return [];', '']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-no-single-flight',
    claim: 'callers that arrive together share one run',
    edits: [['server/preflight/report.ts', 'running ??= inspect', 'running = inspect']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-run-never-again',
    claim: 'a later call runs the checks again',
    edits: [['server/preflight/report.ts', 'running = null;', '']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-host-not-kept',
    claim: 'the snapshot host is the one the last run saw',
    edits: [['server/preflight/report.ts', 'host = report.host;', '']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-no-image-fix',
    claim: 'a WARN row carries a fix',
    edits: [
      [
        'server/preflight/checks.ts',
        '`${usable.name} build -t ${ctx.image} -f server/sandbox/Containerfile server/sandbox`,',
        'null,',
      ],
    ],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-group-wrong',
    claim: 'every row carries the group of its id',
    edits: [['server/preflight/checks.ts', 'group: GROUPS[id],', "group: 'computer',"]],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-kvm-any-os',
    claim: 'only Linux and WSL2 can have kvm',
    edits: [['server/preflight/host.ts', "(kind === 'linux' || kind === 'wsl2') && exists", 'exists']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-shell-env-ignored',
    claim: 'SHELL names the shell',
    edits: [['server/preflight/host.ts', "if (named !== '') return named;", '']],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-shell-no-pwsh',
    claim: 'PowerShell 7 is named pwsh',
    edits: [['server/preflight/host.ts', "? 'pwsh'", "? 'cmd'"]],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'preflight-fake-host-ignored',
    claim: 'AGENT_WORKS_HOST names the reported computer',
    edits: [
      ['server/preflight/host.ts', "FAKE_HOSTS[env.AGENT_WORKS_HOST ?? ''] ?? realHostProbe()", 'realHostProbe()'],
    ],
    tests: ['server/test/preflight.test.ts'],
  },
  {
    name: 'hq-snapshot-no-host',
    claim: 'the snapshot carries the host',
    edits: [['server/hq.ts', 'host: options.preflight?.host() ?? null,', 'host: null,']],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'hq-preflight-no-push',
    claim: 'a preflight run pushes the host it saw',
    edits: [
      [
        'server/hq.ts',
        'const report = await options.preflight.run(boundPort);\n      push();',
        'const report = await options.preflight.run(boundPort);',
      ],
    ],
    tests: ['server/test/hq.test.ts'],
  },
  {
    name: 'cage-not-registered',
    claim: 'the proxy learns each cage by its address',
    edits: [
      [
        'server/sandbox/container.ts',
        '      writeCages(firewall.cagesPath, this.identities);\n      const view',
        '      const view',
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'cage-stays-registered',
    claim: 'a released cage leaves the registry',
    edits: [['server/sandbox/container.ts', '      this.identities.delete(address);\n', '']],
    tests: [DRIVER, RELEASE],
  },
  {
    name: 'release-takes-any-cage-identity',
    claim: 'releasing a cage never removes the identity of the cage that holds its old address now',
    edits: [['server/sandbox/container.ts', '      if (holder !== id) continue;\n', '']],
    tests: [RELEASE],
  },
  {
    name: 'worker-rules-not-registered',
    claim: "a worker's own rules reach the proxy",
    edits: [
      [
        'server/sandbox/container.ts',
        'allow: Object.hasOwn(this.workerAllow, spec.worker) ? (this.workerAllow[spec.worker] ?? []) : [],',
        'allow: [],',
      ],
    ],
    tests: [DRIVER],
  },
  {
    name: 'allow-not-in-rules',
    claim: 'an allowed site is counted as part of the allowlist',
    edits: [['server/sandbox/container.ts', '    this.allowlist = [...this.allowlist, rule];\n', '']],
    tests: [DRIVER],
  },
  {
    name: 'cage-sends-telemetry',
    claim: 'a cage turns off nonessential traffic',
    edits: [
      ['server/sandbox/container.ts', "        '-e',\n        'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1',\n", ''],
    ],
    tests: [DRIVER],
  },
  {
    name: 'cli-ignores-firewall-policy',
    claim: 'serve gives HQ and the driver the configured policy',
    edits: [['server/cli.ts', '      firewall: firewallFromConfig(raw),\n', '      firewall: firewallPolicy(),\n']],
    tests: [CLI],
  },
  {
    name: 'changes-ready-while-red',
    claim: 'a PR with a red check is never READY',
    edits: [
      [
        'server/snapshot/changes.ts',
        "return box.pr === key && !red ? 'READY' : 'DRAFT';",
        "return box.pr === key ? 'READY' : 'DRAFT';",
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-ready-other-pr',
    claim: 'READY belongs to the PR the box holds',
    edits: [
      [
        'server/snapshot/changes.ts',
        "return box.pr === key && !red ? 'READY' : 'DRAFT';",
        "return !red ? 'READY' : 'DRAFT';",
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-qc-never-changes',
    claim: 'a qc box with changes requested reads CHANGES',
    edits: [['server/snapshot/changes.ts', "return box.changesRequested ? 'CHANGES' : 'AT QC';", "return 'AT QC';"]],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-qc-other-pr',
    claim: 'CHANGES belongs to the PR the box holds',
    edits: [['server/snapshot/changes.ts', "      if (box.pr !== key) return 'DRAFT';\n", '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-merged-not-shipped',
    claim: 'a merged PR reads SHIPPED whatever the box says',
    edits: [['server/snapshot/changes.ts', "  if (change.state === 'merged') return 'SHIPPED';\n", '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-closed-not-scrapped',
    claim: 'a closed PR reads SCRAPPED',
    edits: [['server/snapshot/changes.ts', "  if (change.state === 'closed') return 'SCRAPPED';\n", '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-any-repo',
    claim: 'only PRs of the factory repo are listed',
    edits: [['server/snapshot/changes.ts', ' || change.repo.toLowerCase() !== sources.repo.toLowerCase()', '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-unsorted',
    claim: 'PRs that wait for a person come first',
    edits: [['server/snapshot/changes.ts', 'RANK[a.row.stamp] - RANK[b.row.stamp] || ', '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-no-you',
    claim: 'the person who merges is in the approvals row',
    edits: [
      [
        'server/snapshot/changes.ts',
        "return [...peers, { by: 'you', state: row.stamp === 'SHIPPED' ? 'approve' : 'wait' }];",
        'return peers;',
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-peer-not-waiting',
    claim: 'a PR nobody reviewed shows a waiting peer',
    edits: [
      [
        'server/snapshot/changes.ts',
        "peers.push({ by: 'peer', who: box.state === 'qc' ? box.reviewer : null, state: 'wait' });",
        '',
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-marker-from-anyone',
    claim: 'a marker counts only on a review of the reviewer account',
    edits: [
      [
        'server/snapshot/changes.ts',
        'const mark = review.reviewer.toLowerCase() === self ? REVIEW_MARK.exec(review.body) : null;',
        'const mark = REVIEW_MARK.exec(review.body);',
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-marker-shown',
    claim: 'HQ markers are not shown to a person',
    edits: [['server/snapshot/changes.ts', "    .replace(MARKS, '')\n", '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-quote-shown',
    claim: 'HQ quoting is taken off',
    edits: [
      ['server/snapshot/changes.ts', ".replace(FENCED, (_, __, inner: string) => inner.replace(/^│ /gm, ''))", ''],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-rounds-unsorted',
    claim: 'rounds are numbered oldest first',
    edits: [['server/snapshot/changes.ts', '[...reviews].sort((a, b) => a.at - b.at)', 'reviews']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-any-url',
    claim: 'only an http address becomes a link',
    edits: [['server/snapshot/changes.ts', '(/^https?:\\/\\//i.test(url) ? url : null)', "(url === '' ? null : url)"]],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-any-head-check',
    claim: 'only checks of the head are shown',
    edits: [
      ['server/snapshot/changes.ts', '      .filter((check) => check.headSha === snapshot.change.headSha)\n', ''],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-never-reused',
    claim: 'a host answer is reused while nothing changed',
    edits: [
      [
        'server/snapshot/changes.ts',
        'if (seen !== undefined && seen.key === key &&',
        "if (seen !== undefined && seen.key === '' &&",
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-stale-key',
    claim: 'new facts about a PR are read again',
    edits: [['server/snapshot/changes.ts', 'seen.key === key && ', '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-never-expires',
    claim: 'an old host answer is asked again',
    edits: [['server/snapshot/changes.ts', ' && Date.now() - seen.at < (sources.maxAgeMs ?? MAX_AGE_MS)', '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-failure-kept',
    claim: 'a failed host read is not kept',
    edits: [['server/snapshot/changes.ts', '        reads.delete(number);\n', '']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-read-writes',
    claim: 'reading a PR writes nothing to the host',
    edits: [
      [
        'server/snapshot/changes.ts',
        '  const reviewHost = sources.reviewHost ?? sources.host;\n',
        "  const reviewHost = sources.reviewHost ?? sources.host;\n  await sources.host.postComment(sources.repo, number, 'seen');\n",
      ],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-no-brief-url',
    claim: 'the posted brief is linked',
    edits: [
      ['server/snapshot/changes.ts', 'briefUrl: brief === undefined ? null : httpUrl(brief.url),', 'briefUrl: null,'],
    ],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'changes-not-wired',
    claim: 'the CLI cages mode serves /api/changes',
    edits: [['server/modes/cages-config.ts', 'withChanges(mode, sources),', 'mode,']],
    tests: ['server/test/changes.test.ts'],
  },
  {
    name: 'brief-gate-no-pr',
    claim: 'a box with no PR has no brief',
    edits: [
      [
        'server/brief/gate.ts',
        "if (box === undefined || box.state === 'belt' || box.state === 'building') return no('no-pr');",
        "if (box === undefined) return no('no-pr');",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-closed',
    claim: 'a cancelled box has no brief',
    edits: [['server/brief/gate.ts', "  if (box.state === 'cancelled') return no('closed');\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-test',
    claim: 'no brief before HQ sees the checks green',
    edits: [['server/brief/gate.ts', "  if (box.state === 'test') return no('test');\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-review',
    claim: 'no brief before HQ sees the approvals',
    edits: [
      [
        'server/brief/gate.ts',
        "  if (box.state === 'qc') return no(box.changesRequested ? 'changes' : 'review');\n",
        '',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-branch',
    claim: 'the change is the task’s own branch',
    edits: [['server/brief/gate.ts', 'change.branch !== branchOf(task) || ', '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-repo',
    claim: 'the change is in this repo',
    edits: [['server/brief/gate.ts', ' || change.repo.toLowerCase() !== repo.toLowerCase())', ')']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-head-moved',
    claim: 'a head moved on the host drops the brief',
    edits: [['server/brief/gate.ts', "  if (snapshot.change.headSha !== head) return no('head-moved');\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-host-closed',
    claim: 'a PR closed on the host drops the brief',
    edits: [['server/brief/gate.ts', "  if (snapshot.change.state === 'closed') return no('closed');\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-no-checks',
    claim: 'a head with no check is not green',
    edits: [['server/brief/gate.ts', "  if (checks.length === 0) return no('no-checks');\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-other-head-checks',
    claim: 'only the checks of this head count',
    edits: [['server/brief/gate.ts', 'snapshot.checks.filter((check) => check.headSha === head);', 'snapshot.checks;']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-red',
    claim: 'a failed check drops the brief',
    edits: [
      [
        'server/brief/gate.ts',
        "const red = checks.filter((check) => check.state !== 'success');",
        "const red = checks.filter((check) => check.state === 'never');",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-pending',
    claim: 'a pending or skipped check is not green',
    edits: [
      [
        'server/brief/gate.ts',
        "const red = checks.filter((check) => check.state !== 'success');",
        "const red = checks.filter((check) => check.state === 'failure');",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-builder-approves',
    claim: 'a builder cannot approve',
    edits: [['server/brief/gate.ts', '.filter(([who]) => !builders.has(who));', ';']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-author-approves',
    claim: 'the PR author cannot approve',
    edits: [
      ['server/brief/gate.ts', '[...candidate.box.builders, candidate.change.author.v]', '[...candidate.box.builders]'],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-changes',
    claim: 'a standing request for changes drops the brief',
    edits: [['server/brief/gate.ts', "  if (changes.length > 0) return no('changes', changes);\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-approvals',
    claim: 'the approvals must be met on the host',
    edits: [['server/brief/gate.ts', "  if (approvers.length < required) return no('approvals', approvers);\n", '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-gate-one-approval',
    claim: 'as many approvals as the config asks',
    edits: [['server/brief/gate.ts', 'approvers.length < required', 'approvers.length < 1']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-other-head',
    claim: 'a review of another head counts for nothing',
    edits: [['server/brief/gate.ts', '    if (review.commitId !== head) continue;\n', '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-dismissed',
    claim: 'a dismissed review takes the approval away',
    edits: [['server/brief/gate.ts', 'verdicts.delete(who);', 'continue;']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-unsorted',
    claim: 'the latest review wins',
    edits: [['server/brief/gate.ts', '[...reviews].sort((a, b) => a.at - b.at)', 'reviews']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-marker-from-anyone',
    claim: 'a marker counts only from the reviewer login',
    edits: [
      [
        'server/brief/gate.ts',
        'review.reviewer.toLowerCase() === self ? REVIEW_MARK.exec(review.body) : null',
        'REVIEW_MARK.exec(review.body)',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-marker-approves',
    claim: 'a marker is never an approval',
    edits: [
      [
        'server/brief/gate.ts',
        "else if (review.verdict === 'approve') verdicts",
        "else if (review.verdict === 'approve' || mark?.[2] === 'approve') verdicts",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-standing-marker-changes',
    claim: 'a marked request for changes counts',
    edits: [['server/brief/gate.ts', " || mark?.[2] === 'changes') verdicts", ') verdicts']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-phase-merged',
    claim: 'a merged PR is not shown as ready',
    edits: [['server/brief/gate.ts', "snapshot.change.state === 'merged' ? 'merged' : 'ready'", "'ready'"]],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-no-host-gate',
    claim: 'the host read can refuse what HQ believes',
    edits: [
      [
        'server/brief/store.ts',
        "  if (!passed.ok) return { state: 'none', task, why: passed.why, names: passed.names };\n",
        "  if (!passed.ok && passed.why === 'never') return { state: 'none', task, why: passed.why, names: [] };\n",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-snapshot-first',
    claim: 'the snapshot is read after the rest',
    edits: [
      [
        'server/brief/store.ts',
        '  const [files, comments, self] = await Promise.all([',
        '  const early = await sources.host.snapshot(sources.repo, number);\n  const [files, comments, self] = await Promise.all([',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-never-reused',
    claim: 'a host answer is reused',
    edits: [
      [
        'server/brief/store.ts',
        '        return seen.value;\n      const value',
        '        return readHost(sources, number);\n      const value',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-never-expires',
    claim: 'an old host answer is read again',
    edits: [['server/brief/store.ts', 'Date.now() - seen.at < (sources.maxAgeMs ?? MAX_AGE_MS)', 'true']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-files-fatal',
    claim: 'a refused file list does not take the brief away',
    edits: [
      [
        'server/brief/store.ts',
        "  } catch (error) {\n    return {\n      state: 'not_collected',",
        "  } catch (error) {\n    throw error;\n    return {\n      state: 'not_collected',",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-files-no-fallback',
    claim: 'a host with no line counts still names the files',
    edits: [
      [
        'server/brief/store.ts',
        ': (await sources.host.paths(sources.repo, number)).map((path) => ({ path, added: null, deleted: null }));',
        ': [];',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-stale-key',
    claim: 'a change in HQ’s facts reads the host again at once',
    edits: [['server/brief/store.ts', 'seen.key === key && ', '']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-files-uncapped',
    claim: 'the file list is capped',
    edits: [['server/brief/store.ts', 'list: stats.slice(0, MAX_FILES),', 'list: stats,']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-files-partial-total',
    claim: 'a total with a missing count is not a number',
    edits: [
      [
        'server/brief/store.ts',
        'return sum === null || lines === null ? null : sum + lines;',
        'return (sum ?? 0) + (lines ?? 0);',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-unread-shown-ready',
    claim: 'a host that did not answer is named',
    edits: [['server/brief/store.ts', "why: 'unread', names: [answer.message] };", "why: 'head-moved', names: [] };"]],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-unknown-task',
    claim: 'a task with no work order is refused',
    edits: [
      [
        'server/brief/store.ts',
        'if (ticket === undefined) throw new InvalidEvent(`no work order for ${task}`);',
        "if (ticket === undefined) return { state: 'none', task, why: 'no-pr', names: [] };",
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-not-wired',
    claim: 'the CLI cages mode serves /api/briefs',
    edits: [
      [
        'server/modes/cages-config.ts',
        'return withBriefs(withChanges(mode, sources), { ...sources, author: runtime.id });',
        'return withChanges(mode, sources);',
      ],
    ],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'brief-no-line-counts',
    claim: 'the GitHub driver gives line counts',
    edits: [['server/githost/github.ts', "added: lines(file, 'additions'),", 'added: null,']],
    tests: ['server/test/brief.test.ts'],
  },
  {
    name: 'actions-allow-resumes',
    claim: 'Allow never resumes a paused worker',
    edits: [
      [
        'server/hq.ts',
        '    const handled = mode?.route(',
        "    if (url.pathname === '/api/actions/allow') for (const worker of blocked.paused()) blocked.resume(worker);\n    const handled = mode?.route(",
      ],
    ],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-dismiss-resumes',
    claim: 'Dismiss never resumes a paused worker',
    edits: [
      [
        'server/hq.ts',
        '    const handled = mode?.route(',
        "    if (url.pathname === '/api/actions/dismiss') for (const worker of blocked.paused()) blocked.resume(worker);\n    const handled = mode?.route(",
      ],
    ],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-dismiss-hides-nothing',
    claim: 'a dismissed website leaves the list',
    edits: [['server/modes/cages.ts', ' && !dismissed.has(denial.site)', '']],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-dismiss-for-ever',
    claim: 'the next denial brings a dismissed website back',
    edits: [['server/modes/cages.ts', '        dismissed.delete(key.site);\n', '']],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-dismiss-as-allowed',
    claim: 'Dismiss is not an Allow that hides the site for good',
    edits: [['server/modes/cages.ts', 'dismissed.add(site);', 'allowed.add(site);']],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-dismiss-any-name',
    claim: 'only a waiting website can be dismissed',
    edits: [
      [
        'server/modes/cages.ts',
        "if (typeof site !== 'string' || denials.get(site, Date.now()) === undefined)",
        "if (typeof site !== 'string')",
      ],
    ],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'actions-fronting-allowed',
    claim: 'a fronting denial gets no Allow',
    edits: [
      [
        'server/modes/cages.ts',
        'const allow = valid !== null && denial.reason === NOT_ALLOWLISTED;',
        'const allow = valid !== null;',
      ],
    ],
    tests: ['server/test/action-items.test.ts'],
  },
  {
    name: 'terminal-host-shell',
    claim: 'a terminal runs the engine into a cage, never a host shell',
    tests: TERMINAL,
    edits: [['server/sandbox/container.ts', '      file: this.engine.bin,\n', "      file: '/bin/sh',\n"]],
  },
  {
    name: 'terminal-any-id',
    claim: 'an id that is no running cage of this driver opens nothing',
    tests: TERMINAL,
    edits: [
      [
        'server/sandbox/container.ts',
        'attachTerminal(id: string, onGone: () => void): CageTerminal | null {\n    const view = this.cages.get(id);',
        'attachTerminal(id: string, onGone: () => void): CageTerminal | null {\n    const view = this.cages.get(id) ?? this.list()[0];',
      ],
    ],
  },
  {
    name: 'terminal-query-picks-program',
    claim: 'nothing the page sends picks the program',
    tests: TERMINAL,
    edits: [
      ['server/terminal/terminal.ts', 'pty = spawn(command, size);', 'pty = spawn({ ...command, file: cage }, size);'],
    ],
  },
  {
    name: 'terminal-frame-without-type',
    claim: 'only an input frame types',
    tests: TERMINAL,
    edits: [
      [
        'server/terminal/protocol.ts',
        "if (type === 'input' && typeof data === 'string') return { type, data };",
        "if (typeof data === 'string') return { type: 'input', data };",
      ],
    ],
  },
  {
    name: 'terminal-release-silent',
    claim: 'a released cage closes its terminals',
    tests: TERMINAL,
    edits: [['server/sandbox/container.ts', '    for (const gone of watching ?? []) gone();', '    void watching;']],
  },
  {
    name: 'terminal-release-after-rm',
    claim: 'terminals close before the container is removed and none attaches meanwhile',
    tests: TERMINAL,
    edits: [
      [
        'server/sandbox/container.ts',
        "    this.dropCage(id);\n    await this.engine.run(['rm', '-f', view.container]);",
        "    await this.engine.run(['rm', '-f', view.container]);\n    this.dropCage(id);",
      ],
    ],
  },
  {
    name: 'terminal-remove-all-silent',
    claim: 'removing every cage closes every terminal',
    tests: TERMINAL,
    edits: [
      [
        'server/sandbox/container.ts',
        '    for (const id of [...this.cages.keys()]) this.dropCage(id);',
        '    this.cages.clear();',
      ],
    ],
  },
  {
    name: 'terminal-stop-ignored',
    claim: 'the stream closes when HQ releases the cage',
    tests: TERMINAL,
    edits: [['server/terminal/terminal.ts', "() => end(CLOSE.stopped, 'the cage stopped')", '() => {}']],
  },
  {
    name: 'terminal-exit-keeps-stream',
    claim: 'the stream closes when the cage ends the shell',
    tests: TERMINAL,
    edits: [
      [
        'server/terminal/terminal.ts',
        'if (open) end(CLOSE.ended, `the shell ended with code ${code}`);',
        'if (open) stop();',
      ],
    ],
  },
  {
    name: 'terminal-types-after-close',
    claim: 'nothing is typed into a cage once the terminal is closing',
    tests: TERMINAL,
    edits: [['server/terminal/terminal.ts', '    if (!open) return;\n    const frame', '    const frame']],
  },
  {
    name: 'terminal-origin-optional',
    claim: 'an upgrade with no Origin is refused',
    tests: TERMINAL,
    edits: [['server/hq.ts', 'req.headers.origin !== undefined &&', 'true &&']],
  },
  {
    name: 'terminal-any-origin',
    claim: 'a foreign Host or Origin gets no terminal',
    tests: TERMINAL,
    edits: [['server/hq.ts', "path === '/api/terminal' &&\n      sameOrigin(req) &&", "path === '/api/terminal' &&"]],
  },
  {
    name: 'terminal-read-only-types',
    claim: 'a read-only HQ gives no terminal input',
    tests: TERMINAL,
    edits: [['server/hq.ts', '      options.readOnly === undefined\n    )', '      true\n    )']],
  },
  {
    name: 'terminal-logs-input',
    claim: 'what is typed is not logged',
    tests: TERMINAL,
    edits: [
      [
        'server/terminal/terminal.ts',
        "    if (frame?.type === 'input') pty.write(frame.data);",
        "    if (frame?.type === 'input') {\n      console.log(frame.data);\n      pty.write(frame.data);\n    }",
      ],
    ],
  },
  {
    name: 'terminal-keeps-history',
    claim: 'the shell writes no history into the worker home',
    tests: TERMINAL,
    edits: [
      ['server/sandbox/container.ts', "        'HISTFILE=/dev/null',", "        'HISTFILE=/home/agent/.bash_history',"],
    ],
  },
  {
    name: 'terminal-reads-agent-tmux-config',
    claim: 'the shell reads no tmux config the agent can write',
    tests: TERMINAL,
    edits: [['server/sandbox/container.ts', "        '-f',\n        '/dev/null',\n", '']],
  },
  {
    name: 'terminal-no-backpressure',
    claim: 'output waits in the pty while the page is behind',
    tests: TERMINAL,
    edits: [['server/terminal/terminal.ts', '    paused = true;\n    pty.pause();', '    paused = true;']],
  },
  {
    name: 'terminal-no-resume',
    claim: 'output resumes once the page caught up',
    tests: TERMINAL,
    edits: [['server/terminal/terminal.ts', '      paused = false;\n      pty.resume();', '      paused = false;']],
  },
  {
    name: 'terminal-leaves-shell-clients',
    claim: 'a page that goes away asks its client to leave the cage',
    tests: TERMINAL,
    edits: [['server/terminal/terminal.ts', '    pty.write(command.leave);\n', '']],
  },
  {
    name: 'terminal-never-killed',
    claim: 'a client that does not leave is killed',
    tests: TERMINAL,
    edits: [
      [
        'server/terminal/terminal.ts',
        '    leaving = setTimeout(() => pty.kill(), LEAVE_MS).unref();',
        '    leaving = undefined;',
      ],
    ],
  },
  {
    name: 'terminal-hq-close-leaves-pty',
    claim: 'HQ closing kills every pty at once',
    tests: TERMINAL,
    edits: [
      ['server/terminal/terminal.ts', "ws.on('close', () => stop(!closing()));", "ws.on('close', () => stop(true));"],
    ],
  },
  {
    name: 'terminal-unbounded',
    claim: 'the number of open terminals is capped',
    tests: TERMINAL,
    edits: [
      [
        'server/terminal/terminal.ts',
        'if (wss.clients.size > MAX_SESSIONS)',
        'if (wss.clients.size > MAX_SESSIONS * 100)',
      ],
    ],
  },
  {
    name: 'terminal-size-lost',
    claim: 'the cage shell starts at the size of the page',
    tests: TERMINAL,
    edits: [['server/terminal/pty.ts', '      ...size,\n', '']],
  },
  {
    name: 'factory-branch-drops-factory',
    claim: 'two factories never share a branch',
    edits: [['packages/core/src/lifecycle.ts', '`aw/${task}`;', "`aw/${task.slice(task.indexOf('/') + 1)}`;"]],
    tests: ['packages/core/test/factories.test.ts'],
  },
  {
    name: 'factory-of-whole-task',
    claim: 'the factory of a task is its first segment',
    edits: [['packages/core/src/lifecycle.ts', "task.slice(0, task.indexOf('/'));", 'task;']],
    tests: ['packages/core/test/factories.test.ts'],
  },
  {
    name: 'factory-route-ignores-label',
    claim: 'a PR labelled for another factory is not adopted',
    edits: [
      [
        'server/githost/watch.ts',
        'factoryLabel(factoryOf(task)).toLowerCase()) ? task : null;',
        'factoryLabel(factoryOf(task)).toLowerCase()) ? task : task;',
      ],
    ],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-route-needs-label',
    claim: 'a PR with no factory label is routed by its branch',
    edits: [['server/githost/watch.ts', 'return marks.length === 0 || marks', 'return marks']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-route-label-case',
    claim: 'label names are compared without case',
    edits: [['server/githost/watch.ts', '.map((label) => label.toLowerCase())', '']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-label-open-end',
    claim: 'a factory label is the whole name',
    edits: [['server/githost/watch.ts', '`^${PREFIX}${SEGMENT}$`', '`^${PREFIX}${SEGMENT}`']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-adopt-unchecked',
    claim: 'HQ checks the label before it adopts a PR',
    edits: [
      ['server/modes/cages.ts', 'if (found !== null && routeChange(found) !== task)', 'if (found === undefined)'],
    ],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-second-lookup-unchecked',
    claim: 'a PR that appears during the run is checked too',
    edits: [['server/modes/cages.ts', '(await openOn(task)) ??', '(await host.findChange(repo, branch)) ??']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-no-label-asked',
    claim: 'HQ labels the PR it opens',
    edits: [['server/modes/cages.ts', 'label: factoryLabel(factoryOf(task)),', '']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-github-label-fatal',
    claim: 'a refused label leaves the PR open and the job done',
    edits: [['server/githost/github.ts', 'if (!(error instanceof HostError)) throw error;', 'throw error;']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-github-any-label',
    claim: 'only a factory label can be written',
    edits: [
      ['server/githost/github.ts', 'b.labels.length === 1 ? labelProblem(b.labels[0])', 'b.labels.length === 1 ? null'],
    ],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-github-many-labels',
    claim: 'one label is written at a time',
    edits: [
      [
        'server/githost/github.ts',
        'Array.isArray(b.labels) && b.labels.length === 1',
        'Array.isArray(b.labels) && b.labels.length > 0',
      ],
    ],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-github-labels-unread',
    claim: 'a PR carries its labels back',
    edits: [['server/githost/github.ts', "labels.map((label) => str(label, 'name')) : [];", '[] : [];']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-gitlab-any-label',
    claim: 'only a factory label can be written to an MR',
    edits: [['server/githost/gitlab.ts', '(b.labels === undefined ? null : labelProblem(b.labels)) ??', '']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-gitlab-label-unsent',
    claim: 'the MR is opened with its label',
    edits: [['server/githost/gitlab.ts', '...(spec.label === undefined ? {} : { labels: spec.label }),', '']],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-gitlab-labels-unread',
    claim: 'an MR carries its labels back',
    edits: [
      [
        'server/githost/gitlab.ts',
        "labels.filter((label): label is string => typeof label === 'string') : [];",
        '[] : [];',
      ],
    ],
    tests: ['server/test/factories.test.ts'],
  },
  {
    name: 'factory-page-not-served',
    claim: '/f/<factory>/ serves the floor',
    edits: [['server/assets.ts', '(?:f\\/[a-z0-9][a-z0-9-]*\\/?)?$', '$']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-page-serves-below',
    claim: 'nothing below a factory address is the page',
    edits: [['server/assets.ts', '[a-z0-9-]*\\/?)?$/;', '[a-z0-9-]*\\/?)?/;']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-path-anywhere',
    claim: 'only /f/<factory> names a factory',
    edits: [['src/floor/factory.ts', '/^\\/f\\/(', '/\\/f\\/(']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-sees-all',
    claim: 'a factory view holds only its own tasks',
    edits: [['src/floor/factory.ts', 'factory === null || factoryOf(task) === factory;', 'true;']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-boxes-unscoped',
    claim: 'boxes are scoped',
    edits: [['src/floor/factory.ts', 'boxes: only(state.boxes, (box) => mine(box.id)),', 'boxes: state.boxes,']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-changes-unscoped',
    claim: 'PRs are scoped',
    edits: [['src/floor/factory.ts', 'return task !== null && mine(task);', 'return true;']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-shipments-unscoped',
    claim: 'shipments are scoped',
    edits: [
      [
        'src/floor/factory.ts',
        'shipments: only(state.shipments, (shipment) => shipment.members.some(mine)),',
        'shipments: state.shipments,',
      ],
    ],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-actions-unscoped',
    claim: 'action items are scoped',
    edits: [['src/floor/factory.ts', 'snapshot.actions.filter(shown)', 'snapshot.actions']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-task-action-shown',
    claim: 'an item with a task is scoped by it',
    edits: [
      [
        'src/floor/factory.ts',
        'if (action.task !== undefined) return mine(action.task);',
        'if (action.task !== undefined) return true;',
      ],
    ],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-machine-items-hidden',
    claim: 'an item that names no task shows everywhere',
    edits: [['src/floor/factory.ts', 'return tasks.length === 0 || tasks.some(mine);', 'return tasks.some(mine);']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-shipment-alert-unscoped',
    claim: 'a shipment alert follows its members',
    edits: [['src/floor/factory.ts', 'if (shipment !== undefined) return shipment.members;', '']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-pr-alert-unscoped',
    claim: 'a PR alert follows its branch',
    edits: [
      ['src/floor/factory.ts', 'at < 0 ? subject : taskOfBranch(subject.slice(at + 1))', 'at < 0 ? subject : null'],
    ],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-pr-list-unscoped',
    claim: 'the PR list is scoped',
    edits: [['src/screens/prs/model.ts', 'rows.filter((row) => inFactory(factory, row.task))', 'rows']],
    tests: ['src/test/factory-view.test.ts'],
  },
  {
    name: 'factory-brief-unscoped',
    claim: 'a factory opens no brief of another',
    edits: [['src/screens/merge-brief/model.ts', 'task !== null && inFactory(factory, task) ? task : null', 'task']],
    tests: ['src/test/factory-view.test.ts'],
  },
];

const only = process.argv.slice(2);
/**
 * @param {string[]} tests
 * @param {Record<string, string | undefined>} [env]
 */
const vitest = (tests, env = {}) =>
  spawnSync('pnpm', ['vitest', 'run', ...tests], {
    cwd: ROOT,
    env: { ...process.env, ...Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined)) },
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 900_000,
  });

/** @type {string[]} */
const lines = [];
/** @param {string} line */
const log = (line) => {
  console.log(line);
  lines.push(line);
};

const baseline = vitest([...new Set(MUTANTS.flatMap((m) => m.tests))]);
log(`baseline ${baseline.status === 0 ? 'PASS' : 'FAIL'}`);
if (baseline.status !== 0) {
  console.error(baseline.stdout.slice(-2000));
  process.exit(1);
}

let bad = 0;
for (const mutant of MUTANTS) {
  if (only.length > 0 && !only.includes(mutant.name)) continue;
  const originals = new Map();
  try {
    for (const [file, find, replace] of mutant.edits) {
      const path = `${ROOT}/${file}`;
      const text = originals.get(path) ?? readFileSync(path, 'utf8');
      originals.set(path, text);
      const current = readFileSync(path, 'utf8');
      if (!current.includes(find)) throw new Error(`${mutant.name}: pattern not found in ${file}`);
      writeFileSync(path, current.replace(find, replace));
    }
    if (mutant.env !== undefined && Object.values(mutant.env).some((value) => value === undefined)) {
      log(`SKIP ${mutant.name}: needs AW_CASE_TMPDIR on a case-insensitive disk`);
      continue;
    }
    const result = vitest(mutant.tests, mutant.env);
    const caught = result.status !== 0;
    const expected = mutant.survives ? !caught : caught;
    if (!expected) bad += 1;
    log(
      `${expected ? 'OK  ' : 'BAD '} ${mutant.name}: ${caught ? 'caught' : 'survived'}${mutant.survives ? ' (expected to survive)' : ''}. Claim: ${mutant.claim}`,
    );
  } finally {
    for (const [path, text] of originals) writeFileSync(path, text);
  }
}
writeFileSync(process.env.MUTANT_OUT ?? '/tmp/mutants.txt', `${lines.join('\n')}\n`);
process.exit(bad === 0 ? 0 : 1);
