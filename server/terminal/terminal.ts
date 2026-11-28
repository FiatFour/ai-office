import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { type RawData, WebSocket, WebSocketServer } from 'ws';
import type { SandboxDriver } from '../sandbox/container.ts';
import { CLOSE, initialSize, parseFrame, type Size } from './protocol.ts';
import { loadPty, type Pty, type SpawnPty } from './pty.ts';

/**
 * A person's terminal in a worker's cage, over a WebSocket. Nothing here keeps or logs what passes through:
 * a person can type or see the cage's login.
 */

const MAX_SESSIONS = 16;
const MAX_FRAME = 256 * 1024;
/** How long a shell has to leave the cage before its engine client is killed. */
export const LEAVE_MS = 2000;
/** Output waits in the pty while the browser is this far behind. */
export const HIGH_WATER = 1024 * 1024;

export interface TerminalOptions {
  readonly driver: () => Promise<Pick<SandboxDriver, 'attachTerminal'> | null>;
  readonly load?: () => Promise<SpawnPty>;
}

export interface Terminals {
  /** The caller has already refused a foreign Host or Origin and a read-only HQ. */
  upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void;
  close(): void;
}

const bridge = (
  ws: WebSocket,
  driver: Pick<SandboxDriver, 'attachTerminal'>,
  spawn: SpawnPty,
  cage: string,
  size: Size,
  closing: () => boolean,
): void => {
  let stop: (cageStays?: boolean) => void = () => {};
  const end = (code: number, reason: string): void => {
    stop();
    ws.close(code, reason);
  };
  // The id is only looked up. The program and its arguments are the driver's.
  const command = driver.attachTerminal(cage, () => end(CLOSE.stopped, 'the cage stopped'));
  if (command === null) {
    end(CLOSE.unknown, 'no cage with that id is running');
    return;
  }
  let pty: Pty;
  try {
    pty = spawn(command, size);
  } catch {
    command.release();
    end(CLOSE.failed, 'the terminal did not start');
    return;
  }
  let open = true;
  let paused = false;
  let leaving: NodeJS.Timeout | undefined;
  // A page that goes away leaves a shell behind in a cage that stays, so that shell is asked to leave first.
  stop = (cageStays = false) => {
    if (!open) return;
    open = false;
    command.release();
    if (!cageStays) return pty.kill();
    pty.resume();
    pty.write(command.leave);
    leaving = setTimeout(() => pty.kill(), LEAVE_MS).unref();
  };
  pty.onData((data) => {
    if (!open) return;
    ws.send(data, () => {
      if (!paused || ws.bufferedAmount >= HIGH_WATER) return;
      paused = false;
      pty.resume();
    });
    if (paused || ws.bufferedAmount < HIGH_WATER) return;
    paused = true;
    pty.pause();
  });
  pty.onExit((code) => {
    clearTimeout(leaving);
    if (open) end(CLOSE.ended, `the shell ended with code ${code}`);
  });
  ws.on('message', (raw: RawData) => {
    // Frames already on the wire still arrive after a close was sent. None of them may reach the cage.
    if (!open) return;
    const frame = parseFrame(raw.toString());
    if (frame?.type === 'input') pty.write(frame.data);
    else if (frame?.type === 'resize') pty.resize(frame);
  });
  ws.on('close', () => stop(!closing()));
};

export const terminals = ({ driver, load = loadPty }: TerminalOptions): Terminals => {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME });
  let spawner: Promise<SpawnPty | null> | null = null;
  let closed = false;
  return {
    upgrade(req, socket, head) {
      // The wait below leaves the raw socket with no listener, and an unheard error would end HQ.
      const ignore = (): void => {};
      socket.on('error', ignore);
      const query = new URL(req.url ?? '/', 'http://x').searchParams;
      spawner ??= load().catch(() => null);
      void Promise.all([driver().catch(() => null), spawner]).then(([active, spawn]) => {
        if (closed || socket.destroyed) return void socket.destroy();
        wss.handleUpgrade(req, socket, head, (ws) => {
          socket.off('error', ignore);
          ws.on('error', () => ws.terminate());
          if (active === null) return ws.close(CLOSE.failed, 'no container engine is available');
          if (spawn === null) return ws.close(CLOSE.failed, 'node-pty did not load on this machine');
          if (wss.clients.size > MAX_SESSIONS) return ws.close(CLOSE.busy, 'too many terminals are open');
          bridge(ws, active, spawn, query.get('cage') ?? '', initialSize(query), () => closed);
        });
      });
    },
    close() {
      closed = true;
      // `terminate` emits `close`, which kills the pty.
      for (const ws of wss.clients) if (ws.readyState !== WebSocket.CLOSED) ws.terminate();
      wss.close();
    },
  };
};
