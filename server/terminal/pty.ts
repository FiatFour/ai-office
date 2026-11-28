import type { Size } from './protocol.ts';

/** The one program a terminal runs. Only the sandbox driver makes one. */
export interface PtyCommand {
  readonly file: string;
  readonly args: readonly string[];
  readonly env: NodeJS.ProcessEnv;
}

export interface Pty {
  onData(listener: (data: string) => void): void;
  onExit(listener: (code: number) => void): void;
  write(data: string): void;
  resize(size: Size): void;
  pause(): void;
  resume(): void;
  kill(): void;
}

export type SpawnPty = (command: PtyCommand, size: Size) => Pty;

/** node-pty is native, so it is loaded on the first terminal: a machine that cannot load it still runs HQ. */
export const loadPty = async (): Promise<SpawnPty> => {
  const { spawn } = await import('node-pty');
  return ({ file, args, env }, size) => {
    const windows = process.platform === 'win32';
    const child = spawn(windows && !file.endsWith('.exe') ? `${file}.exe` : file, [...args], {
      name: 'xterm-256color',
      ...size,
      env,
      // With the inbox ConPTY a console host outlives a child that exits on its own (docs/spikes/P0-5-terminal.md).
      ...(windows ? { useConptyDll: true } : {}),
    });
    // After the child exits, node-pty throws on some platforms. A late key or resize is not an error.
    const quietly = (act: () => void): void => {
      try {
        act();
      } catch {}
    };
    return {
      onData: (listener) => void child.onData(listener),
      onExit: (listener) => void child.onExit(({ exitCode }) => listener(exitCode)),
      write: (data) => quietly(() => child.write(data)),
      resize: ({ cols, rows }) => quietly(() => child.resize(cols, rows)),
      pause: () => quietly(() => child.pause()),
      resume: () => quietly(() => child.resume()),
      kill: () => quietly(() => child.kill()),
    };
  };
};
