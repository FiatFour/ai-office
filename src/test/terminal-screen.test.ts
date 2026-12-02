import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLOSE } from '../../server/terminal/protocol.ts';
import { i18n, initI18n } from '../floor/i18n.ts';
import { chunks, closedBy, socketUrl, targetsOf } from '../screens/terminal/model.ts';
import { Targets } from '../screens/terminal/view.tsx';

beforeAll(async () => {
  await initI18n('en');
});

const cage = (id: string, worker: string, task: string) => ({ id, worker, task, container: `c-${id}`, workdir: '/h' });

describe('the terminal screen', () => {
  it('offers one chip for each running cage and nothing else', () => {
    const targets = targetsOf([cage('a', 'nova', 'x/t1'), null, { id: 'b' }, cage('c', 'vega', 'x/t2')]);
    expect(targets.map((target) => target.cage)).toEqual(['a', 'c']);
    const html = renderToStaticMarkup(createElement(Targets, { targets, picked: 'c', onPick: () => {} }));
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(i18n.t('terminal.noHost')).toContain('no shell on this machine');
  });

  it('names the task on the chips of a worker with two cages', () => {
    const targets = targetsOf([cage('a', 'nova', 'x/t1'), cage('b', 'nova', 'x/t2')]);
    const html = renderToStaticMarkup(createElement(Targets, { targets, picked: null, onPick: () => {} }));
    expect(html).toContain('nova · x/t1');
    expect(html).toContain('nova · x/t2');
  });

  it('asks for a cage id and a size, nothing else', () => {
    expect(socketUrl('http://127.0.0.1:7420/?lang=th#/terminal', 'a&cmd=sh', { cols: 80, rows: 24 })).toBe(
      'ws://127.0.0.1:7420/api/terminal?cage=a%26cmd%3Dsh&cols=80&rows=24',
    );
  });

  it('says why a terminal closed', () => {
    expect(closedBy(CLOSE.stopped)).toEqual({ phase: 'closed', why: 'stopped' });
    expect(closedBy(CLOSE.ended)).toEqual({ phase: 'closed', why: 'ended' });
    expect(closedBy(1006)).toEqual({ phase: 'closed', why: 'lost' });
  });

  it('cuts a long paste without splitting a character', () => {
    const paste = `abc${'😀'.repeat(5)}z`;
    const parts = chunks(paste, 4);
    expect(parts.join('')).toBe(paste);
    for (const part of parts) expect(part).not.toMatch(/\p{Surrogate}/u);
    expect(chunks('')).toEqual([]);
  });
});
