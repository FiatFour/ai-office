import { CLOSE, type Size } from '../../../server/terminal/protocol.ts';

export interface Target {
  readonly cage: string;
  readonly worker: string;
  readonly task: string;
}

/** One chip per running cage. A terminal opens nowhere else, so there is nothing else to choose. */
export const targetsOf = (cages: readonly unknown[]): readonly Target[] =>
  cages.flatMap((cage) => {
    if (cage === null || typeof cage !== 'object') return [];
    const { id, worker, task } = cage as Record<string, unknown>;
    return typeof id === 'string' && typeof worker === 'string' && typeof task === 'string'
      ? [{ cage: id, worker, task }]
      : [];
  });

export const socketUrl = (page: string, cage: string, size: Size): string => {
  const url = new URL('/api/terminal', page);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.search = new URLSearchParams({ cage, cols: String(size.cols), rows: String(size.rows) }).toString();
  return url.href;
};

export type Status =
  | { readonly phase: 'connecting' }
  | { readonly phase: 'live' }
  | { readonly phase: 'closed'; readonly why: 'ended' | 'stopped' | 'unknown' | 'busy' | 'failed' | 'lost' };

const WHY = {
  [CLOSE.ended]: 'ended',
  [CLOSE.stopped]: 'stopped',
  [CLOSE.unknown]: 'unknown',
  [CLOSE.busy]: 'busy',
  [CLOSE.failed]: 'failed',
} as const;

/** `lost` is any other end, a refused upgrade or an HQ that stopped. */
export const closedBy = (code: number): Status => ({
  phase: 'closed',
  why: WHY[code as keyof typeof WHY] ?? 'lost',
});

/** A paste can be larger than the frame HQ accepts. A surrogate pair is never split. */
export const chunks = (data: string, size = 16 * 1024): string[] => {
  const out: string[] = [];
  for (let at = 0; at < data.length; ) {
    let end = Math.min(at + size, data.length);
    const last = data.charCodeAt(end - 1);
    if (end < data.length && last >= 0xd800 && last <= 0xdbff) end += 1;
    out.push(data.slice(at, end));
    at = end;
  }
  return out;
};
