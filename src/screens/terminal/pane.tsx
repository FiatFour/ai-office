import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@xterm/xterm/css/xterm.css';
import { chunks, closedBy, type Status, socketUrl } from './model.ts';
import { adoptStyles } from './styles.ts';
import './terminal.css';

const FONT = '"VT323", "Sarabun", monospace';

/** The artboard's screen colours. Every colour a program can name stays readable on the dark background. */
const THEME = {
  background: '#0d1a24',
  foreground: '#d7ffe6',
  cursor: '#ffca28',
  cursorAccent: '#0d1a24',
  selectionBackground: '#37546b',
  black: '#8b98a5',
  red: '#ff8a80',
  green: '#66bb6a',
  yellow: '#ffca28',
  blue: '#82b1ff',
  magenta: '#d7a6ff',
  cyan: '#4dd0e1',
  white: '#eceff1',
  brightBlack: '#9aa1ab',
  brightRed: '#ffab9f',
  brightGreen: '#9be69f',
  brightYellow: '#ffe082',
  brightBlue: '#b3ceff',
  brightMagenta: '#e8ccff',
  brightCyan: '#9eeaf5',
  brightWhite: '#ffffff',
};

const calm = (): MediaQueryList => matchMedia('(prefers-reduced-motion: reduce)');

/**
 * One shell in one cage, from mount to unmount. Give it a new `key` to open another. What passes through lives only in
 * this page: nothing is stored or logged.
 */
export const TerminalPane = ({
  cage,
  onStatus,
  onLeave,
}: {
  cage: string;
  onStatus?: (status: Status) => void;
  /** Ctrl+Shift+Enter: the shell takes Tab, so the keyboard needs another way out. */
  onLeave?: () => void;
}) => {
  const { t } = useTranslation();
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ phase: 'connecting' });
  const told = useRef({ onStatus, onLeave });
  told.current = { onStatus, onLeave };
  const label = t('terminal.input');

  useEffect(() => {
    told.current.onStatus?.(status);
  }, [status]);

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    let gone = false;
    let undo = (): void => {};
    const start = (): void => {
      if (gone) return;
      const motion = calm();
      Terminal.strings.promptLabel = label;
      const term = new Terminal({
        fontFamily: FONT,
        fontSize: 18,
        theme: THEME,
        cursorBlink: !motion.matches,
        cursorStyle: 'block',
        scrollback: 2000,
        // The cage writes this output. A link in it must not send the person anywhere.
        linkHandler: { activate: () => {} },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      const unstyle = adoptStyles(element);
      term.open(element);
      fit.fit();
      const socket = new WebSocket(socketUrl(location.href, cage, term));
      const send = (frame: unknown): void => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(frame));
      };
      socket.onopen = () => {
        setStatus({ phase: 'live' });
        send({ type: 'resize', cols: term.cols, rows: term.rows });
        term.focus();
      };
      socket.onmessage = (event) => term.write(String(event.data));
      socket.onclose = (event) => {
        term.options.disableStdin = true;
        setStatus(closedBy(event.code));
      };
      term.onData((data) => {
        for (const part of chunks(data)) send({ type: 'input', data: part });
      });
      term.onResize(({ cols, rows }) => send({ type: 'resize', cols, rows }));
      term.attachCustomKeyEventHandler((event) => {
        if (!(event.ctrlKey && event.shiftKey && event.key === 'Enter')) return true;
        if (event.type === 'keydown') told.current.onLeave?.();
        return false;
      });
      const resized = new ResizeObserver(() => fit.fit());
      resized.observe(element);
      const stillness = (): void => {
        term.options.cursorBlink = !motion.matches;
      };
      motion.addEventListener('change', stillness);
      undo = () => {
        motion.removeEventListener('change', stillness);
        resized.disconnect();
        socket.onclose = null;
        socket.close();
        term.dispose();
        unstyle();
      };
    };
    // xterm measures one cell when it opens, so the font has to be there first.
    void document.fonts.load(`18px "VT323"`).then(start, start);
    return () => {
      gone = true;
      undo();
    };
  }, [cage, label]);

  return <div className="term-screen" ref={host} data-terminal={status.phase} />;
};
