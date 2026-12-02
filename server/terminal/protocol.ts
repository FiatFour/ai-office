/**
 * The terminal's wire format, shared by HQ and the screen, so it imports nothing.
 * Browser to HQ is one JSON frame, `input` or `resize`. HQ to browser is raw terminal text, and the close code says why.
 */

export type ClientFrame =
  | { readonly type: 'input'; readonly data: string }
  | { readonly type: 'resize'; readonly cols: number; readonly rows: number };

export interface Size {
  readonly cols: number;
  readonly rows: number;
}

export const CLOSE = {
  /** The shell in the cage ended, by `exit` or because its container did. */
  ended: 4000,
  /** HQ released the cage. */
  stopped: 4001,
  /** No cage of this HQ has that id. */
  unknown: 4004,
  /** HQ cannot run a terminal on this machine. */
  failed: 1011,
  /** Too many terminals are open. */
  busy: 1013,
} as const;

const MAX_SIDE = 1000;

const isSide = (n: unknown): n is number => Number.isInteger(n) && Number(n) > 0 && Number(n) <= MAX_SIDE;

/** Anything that is not exactly an input or a size is dropped: no frame names a command, a program or a folder. */
export const parseFrame = (raw: string): ClientFrame | null => {
  let frame: unknown;
  try {
    frame = JSON.parse(raw);
  } catch {
    return null;
  }
  if (frame === null || typeof frame !== 'object') return null;
  const { type, data, cols, rows } = frame as Record<string, unknown>;
  if (type === 'input' && typeof data === 'string') return { type, data };
  if (type === 'resize' && isSide(cols) && isSide(rows)) return { type, cols, rows };
  return null;
};

export const initialSize = (query: URLSearchParams): Size => {
  const side = (name: string, fallback: number): number => {
    const n = Number(query.get(name) ?? Number.NaN);
    return isSide(n) ? n : fallback;
  };
  return { cols: side('cols', 80), rows: side('rows', 24) };
};
