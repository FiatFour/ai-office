import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { startHq } from '../hq.ts';
import { type CageTerminal, SandboxDriver } from '../sandbox/container.ts';
import { CLOSE, initialSize, parseFrame, type Size } from '../terminal/protocol.ts';
import { loadPty, type Pty, type PtyCommand, type SpawnPty } from '../terminal/pty.ts';
import { HIGH_WATER, LEAVE_MS, type TerminalOptions, terminals } from '../terminal/terminal.ts';
import { folder, hasSqlite, tempDir } from './helpers.ts';
import { pooledEngine } from './sandbox/pooled-engine.ts';

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

describe('terminal frames', () => {
  it('reads input and resize, and nothing else', () => {
    expect(parseFrame('{"type":"input","data":"ls\\r"}')).toEqual({ type: 'input', data: 'ls\r' });
    expect(parseFrame('{"type":"resize","cols":120,"rows":40,"cmd":"sh"}')).toEqual({
      type: 'resize',
      cols: 120,
      rows: 40,
    });
    for (const raw of [
      'not json',
      'null',
      '"input"',
      '{"type":"input","data":5}',
      '{"type":"resize","cols":0,"rows":40}',
      '{"type":"resize","cols":1001,"rows":40}',
      '{"type":"resize","cols":12.5,"rows":40}',
      '{"type":"exec","cmd":"sh"}',
      '{"type":"exec","data":"sh"}',
    ])
      expect(parseFrame(raw), raw).toBeNull();
  });

  it('takes a first size from the address only when both ends are sane', () => {
    expect(initialSize(new URLSearchParams('cols=100&rows=30'))).toEqual({ cols: 100, rows: 30 });
    expect(initialSize(new URLSearchParams('cols=-1&rows=abc'))).toEqual({ cols: 80, rows: 24 });
  });
});

describe('the one command a terminal may run', () => {
  const setup = async () => {
    const { engine, hooks } = pooledEngine();
    const driver = new SandboxDriver({ engine, home: tempDir('term'), hq: 'abc123', image: 'img' });
    cleanups.push(() => driver.removeAll());
    const start = (worker: string) =>
      driver.startCage({ task: `acme/${worker}`, worker, source: folder(tempDir('term-src'), 'source') });
    return { driver, hooks, start };
  };

  it('is the engine entering a cage of this driver, with a tmux of its own and no history file', async () => {
    const { driver, start } = await setup();
    const cage = await start('nova');
    const command = driver.attachTerminal(cage.id, () => {});
    expect(command?.file).toBe('docker');
    expect(command?.env).toEqual({ DOCKER_HOST: 'unix:///fake.sock' });
    expect(command?.args.join(' ')).toBe(
      `exec -it -w /work -e TERM=xterm-256color -e LANG=C.UTF-8 -e HISTFILE=/dev/null ${cage.container} tmux -u -L aw-person -f /dev/null new-session -A -s aw bash --noprofile --norc ; set-option status off ; set-option -s user-keys[0] ${command?.leave} ; bind-key -n User0 detach-client`,
    );
  });

  it('is nothing for any id that is not a running cage of this driver', async () => {
    const { driver, start } = await setup();
    const cage = await start('nova');
    for (const id of ['', cage.container, '--privileged', 'aw-p0-3-cage', `${cage.id} sh`, '__proto__'])
      expect(
        driver.attachTerminal(id, () => {}),
        id,
      ).toBeNull();
  });

  it('tells a terminal its cage is going before the container is removed, and lets none attach meanwhile', async () => {
    const { driver, hooks, start } = await setup();
    const cage = await start('nova');
    let gone = 0;
    driver.attachTerminal(cage.id, () => {
      gone += 1;
    });
    const left = driver.attachTerminal(cage.id, () => {
      throw new Error('a detached terminal was told');
    });
    left?.release();
    const during: unknown[] = [];
    hooks.removed = async () => {
      during.push(
        gone,
        driver.attachTerminal(cage.id, () => {}),
      );
    };
    await driver.releaseCage(cage.id);
    expect(during).toEqual([1, null]);
    expect(gone).toBe(1);
  });

  it('tells every terminal when HQ removes all cages', async () => {
    const { driver, start } = await setup();
    const told: string[] = [];
    for (const worker of ['nova', 'vega']) {
      const cage = await start(worker);
      driver.attachTerminal(cage.id, () => told.push(worker));
    }
    await driver.removeAll();
    expect(told).toEqual(['nova', 'vega']);
    expect(driver.list()).toEqual([]);
  });
});

const fakePty = () => {
  const calls = { written: [] as string[], sizes: [] as Size[], kills: 0, pauses: 0, resumes: 0 };
  let data: (chunk: string) => void = () => {};
  let exit: (code: number) => void = () => {};
  const pty: Pty = {
    onData: (listener) => {
      data = listener;
    },
    onExit: (listener) => {
      exit = listener;
    },
    write: (text) => calls.written.push(text),
    resize: ({ cols, rows }) => calls.sizes.push({ cols, rows }),
    pause: () => {
      calls.pauses += 1;
    },
    resume: () => {
      calls.resumes += 1;
    },
    kill: () => {
      calls.kills += 1;
    },
  };
  return { pty, calls, say: (chunk: string) => data(chunk), exit: (code: number) => exit(code) };
};

const COMMAND = { file: 'engine', args: ['exec', '-it', 'the-cage'], env: {}, leave: '<leave>' };

/** `terminals` behind a bare server, over a driver with one cage and a fake pty. */
const bridge = async (over: Partial<TerminalOptions> = {}) => {
  const ptys: ReturnType<typeof fakePty>[] = [];
  const spawned: { command: PtyCommand; size: Size }[] = [];
  const watching = { gone: () => {}, released: 0 };
  const driver = {
    attachTerminal: (id: string, onGone: () => void): CageTerminal | null => {
      if (id !== 'c1') return null;
      watching.gone = onGone;
      return {
        ...COMMAND,
        release: () => {
          watching.released += 1;
        },
      };
    },
  };
  const spawn: SpawnPty = (command, size) => {
    spawned.push({ command, size });
    const made = fakePty();
    ptys.push(made);
    return made.pty;
  };
  const served = terminals({ driver: async () => driver, load: async () => spawn, ...over });
  const server: Server = createServer();
  server.on('upgrade', (req, socket, head) => served.upgrade(req, socket, head));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  cleanups.push(() => {
    served.close();
    server.closeAllConnections();
    server.close();
  });
  const connect = async (query = 'cage=c1') => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/api/terminal?${query}`);
    cleanups.push(() => socket.terminate());
    const got: string[] = [];
    socket.on('message', (chunk) => got.push(String(chunk)));
    const closed = new Promise<{ code: number; reason: string }>((resolve) =>
      socket.on('close', (code, reason) => resolve({ code, reason: String(reason) })),
    );
    await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject));
    const send = (frame: unknown) => socket.send(typeof frame === 'string' ? frame : JSON.stringify(frame));
    return { socket, got, closed, send };
  };
  return { served, connect, ptys, spawned, watching };
};

describe('a terminal session', () => {
  it('runs only the command of the driver, whatever the address or a frame asks for', async () => {
    const { connect, spawned, ptys } = await bridge();
    const { send } = await connect('cage=c1&cols=90&rows=20&file=/bin/sh&args=-c&cmd=id&shell=1&folder=/');
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    send({ type: 'exec', cmd: 'id' });
    send('id');
    send({ type: 'input', data: 'ls\r', file: '/bin/sh' });
    send({ type: 'resize', cols: 100, rows: 40 });
    await vi.waitFor(() => expect(ptys[0]?.calls.sizes).toEqual([{ cols: 100, rows: 40 }]));
    expect(ptys[0]?.calls.written).toEqual(['ls\r']);
    expect(spawned).toHaveLength(1);
    expect(spawned[0]?.size).toEqual({ cols: 90, rows: 20 });
    expect({ ...spawned[0]?.command, release: undefined }).toEqual({ ...COMMAND, release: undefined });
  });

  it('starts nothing for an id with no cage', async () => {
    const { connect, spawned } = await bridge();
    for (const query of ['cage=other', '', 'cage='])
      expect((await (await connect(query)).closed).code, query).toBe(CLOSE.unknown);
    expect(spawned).toEqual([]);
  });

  it('sends the output and closes when the shell ends', async () => {
    const { connect, ptys, watching } = await bridge();
    const { got, closed } = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    ptys[0]?.say('hello');
    ptys[0]?.exit(137);
    expect(await closed).toEqual({ code: CLOSE.ended, reason: 'the shell ended with code 137' });
    expect(got).toEqual(['hello']);
    expect(ptys[0]?.calls.kills).toBe(1);
    expect(watching.released).toBe(1);
  });

  it('closes when the cage stops and types nothing more into it', async () => {
    const { connect, ptys, watching } = await bridge();
    const { socket, send, closed } = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    watching.gone();
    // Still open on this end until the close frame arrives.
    expect(socket.readyState).toBe(WebSocket.OPEN);
    send({ type: 'input', data: 'late\r' });
    expect(await closed).toEqual({ code: CLOSE.stopped, reason: 'the cage stopped' });
    expect(ptys[0]?.calls.written).toEqual([]);
    expect(ptys[0]?.calls.kills).toBe(1);
  });

  it('asks the shell to leave the cage when the page goes, and kills it only if it stays', async () => {
    const { connect, ptys, watching } = await bridge();
    const page = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    cleanups.push(() => vi.useRealTimers());
    page.socket.close();
    await vi.waitFor(() => expect(ptys[0]?.calls.written).toEqual(['<leave>']));
    expect(watching.released).toBe(1);
    expect(ptys[0]?.calls.kills).toBe(0);
    vi.advanceTimersByTime(LEAVE_MS);
    expect(ptys[0]?.calls.kills).toBe(1);

    const second = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(2));
    second.socket.close();
    await vi.waitFor(() => expect(ptys[1]?.calls.written).toEqual(['<leave>']));
    ptys[1]?.exit(0);
    vi.advanceTimersByTime(LEAVE_MS);
    expect(ptys[1]?.calls.kills).toBe(0);
  });

  it('kills every pty at once when HQ closes', async () => {
    const { served, connect, ptys } = await bridge();
    const page = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    served.close();
    await page.closed;
    await vi.waitFor(() => expect(ptys[0]?.calls.kills).toBe(1));
    expect(ptys[0]?.calls.written).toEqual([]);
  });

  it('holds the output in the pty while the page is not reading', async () => {
    const { connect, ptys } = await bridge();
    const { socket, got } = await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(1));
    socket.pause();
    const chunk = 'x'.repeat(HIGH_WATER);
    let sent = 0;
    while (ptys[0]?.calls.pauses === 0 && sent < 64) {
      ptys[0].say(chunk);
      sent += 1;
    }
    expect(ptys[0]?.calls.pauses).toBe(1);
    expect(ptys[0]?.calls.resumes).toBe(0);
    socket.resume();
    await vi.waitFor(() => expect(ptys[0]?.calls.resumes).toBe(1), { timeout: 20_000 });
    await vi.waitFor(() => expect(got.join('').length).toBe(sent * HIGH_WATER), { timeout: 20_000 });
  }, 60_000);

  it('says why when it cannot run', async () => {
    const why = async (over: Partial<TerminalOptions>) => (await (await bridge(over)).connect()).closed;
    expect(await why({ driver: async () => null })).toEqual({
      code: CLOSE.failed,
      reason: 'no container engine is available',
    });
    expect(
      await why({
        load: async () => {
          throw new Error('no native module');
        },
      }),
    ).toEqual({ code: CLOSE.failed, reason: 'node-pty did not load on this machine' });
    const throwing = await bridge({
      load: async () => () => {
        throw new Error('spawn');
      },
    });
    expect((await (await throwing.connect()).closed).code).toBe(CLOSE.failed);
    expect(throwing.watching.released).toBe(1);
  });

  it('refuses a seventeenth terminal', async () => {
    const { connect, ptys } = await bridge();
    for (let n = 0; n < 16; n += 1) await connect();
    await vi.waitFor(() => expect(ptys).toHaveLength(16));
    expect((await (await connect()).closed).code).toBe(CLOSE.busy);
    expect(ptys).toHaveLength(16);
  });
});

/** The native module on this OS and Node version, with no HQ, so it also runs where HQ cannot. */
describe('node-pty', () => {
  it('loads, gives the child a terminal of the asked size, and reports its end', async () => {
    const spawn = await loadPty();
    const script = "process.stdout.write('tty '+process.stdout.isTTY+' '+process.stdout.columns);process.exit(3)";
    const pty = spawn({ file: process.execPath, args: ['-e', script], env: process.env }, { cols: 93, rows: 20 });
    let out = '';
    pty.onData((data) => {
      out += data;
    });
    const code = await new Promise<number>((resolve) => pty.onExit(resolve));
    expect(code).toBe(3);
    await vi.waitFor(() => expect(out).toContain('tty true 93'), { timeout: 20_000 });
    pty.write('late');
    pty.resize({ cols: 10, rows: 10 });
    pty.kill();
  }, 60_000);
});

/** A "cage shell" that is a Node child, so real HQ, WebSocket and node-pty run on every OS without a container. */
const ECHO = "process.stdout.write('ready\\n');process.stdin.on('data',d=>process.stdout.write('got '+d))";

describe.skipIf(!hasSqlite)('the terminal on a running HQ', () => {
  const boot = async (readOnly?: string) => {
    const attached: string[] = [];
    const driver = {
      list: () => [],
      rules: () => [],
      removeAll: async () => ({ containers: 0, networks: 0 }),
      attachTerminal: (id: string): CageTerminal => {
        attached.push(id);
        return { file: process.execPath, args: ['-e', ECHO], env: process.env, leave: '', release: () => {} };
      },
    } as unknown as SandboxDriver;
    const home = tempDir('term-hq');
    const hq = await startHq({
      home,
      port: 0,
      makeDriver: async () => driver,
      ...(readOnly === undefined ? {} : { readOnly }),
    });
    cleanups.push(() => hq.close());
    const address = `${hq.url.replace('http', 'ws')}/api/terminal?cage=c1`;
    const open = (headers: Record<string, string>) =>
      new Promise<WebSocket | 'refused'>((resolve) => {
        const socket = new WebSocket(address, { headers });
        cleanups.push(() => socket.terminate());
        socket.on('open', () => resolve(socket));
        socket.on('error', () => resolve('refused'));
      });
    return { hq, home, attached, open };
  };

  it('opens only for a page of this HQ: its Host and an Origin that matches it', async () => {
    const { hq, attached, open } = await boot();
    const own = `http://127.0.0.1:${hq.port}`;
    const refused: Record<string, string>[] = [
      {},
      { origin: 'http://evil.example' },
      { origin: 'null' },
      { origin: `http://localhost:${hq.port}` },
      { origin: `http://127.0.0.1:${hq.port + 1}` },
      { origin: 'http://rebind.example', host: 'rebind.example' },
      { origin: own, host: 'rebind.example' },
    ];
    for (const headers of refused) expect(await open(headers), JSON.stringify(headers)).toBe('refused');
    expect(attached).toEqual([]);
    expect(await open({ origin: own })).not.toBe('refused');
    await vi.waitFor(() => expect(attached).toEqual(['c1']));
  });

  it('gives a read-only HQ no terminal', async () => {
    const { hq, attached, open } = await boot('demo mode is read-only');
    expect(await open({ origin: `http://127.0.0.1:${hq.port}` })).toBe('refused');
    expect(attached).toEqual([]);
  });

  it('relays a real pty and keeps nothing of what passed through', async () => {
    const written: string[] = [];
    const keep = (...parts: unknown[]) => {
      written.push(parts.map(String).join(' '));
      return true;
    };
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      const spy = vi.spyOn(console, method).mockImplementation(keep);
      cleanups.push(() => spy.mockRestore());
    }
    for (const stream of [process.stdout, process.stderr]) {
      const spy = vi.spyOn(stream, 'write').mockImplementation(keep);
      cleanups.push(() => spy.mockRestore());
    }
    const { hq, home, open } = await boot();
    const socket = await open({ origin: `http://127.0.0.1:${hq.port}` });
    if (socket === 'refused') throw new Error('refused');
    let out = '';
    socket.on('message', (chunk) => {
      out += String(chunk);
    });
    await vi.waitFor(() => expect(out).toContain('ready'), { timeout: 20_000 });
    socket.send(JSON.stringify({ type: 'input', data: 'TYPED-SECRET\r' }));
    await vi.waitFor(() => expect(out).toContain('got TYPED-SECRET'), { timeout: 20_000 });
    await hq.close();
    const kept = readdirSync(home, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'latin1'));
    expect(kept.length).toBeGreaterThan(0);
    expect([...kept, ...written].filter((text) => text.includes('TYPED-SECRET'))).toEqual([]);
  }, 60_000);
});
