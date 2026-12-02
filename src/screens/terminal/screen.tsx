import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useHq } from '../../floor/useHq.ts';
import { type Status, targetsOf } from './model.ts';
import { TerminalPane } from './pane.tsx';
import { StatusLine, Targets } from './view.tsx';
import './terminal.css';

const TerminalScreen = () => {
  const { t } = useTranslation();
  const { snapshot } = useHq();
  const targets = targetsOf(snapshot?.cages ?? []);
  const [picked, setPicked] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>({ phase: 'connecting' });
  const section = useRef<HTMLElement>(null);
  const first = targets[0]?.cage ?? null;
  // The first cage seen stays picked, also after it stops, so its closed terminal stays on the page.
  useEffect(() => {
    if (picked === null && first !== null) setPicked(first);
  }, [picked, first]);
  const current = targets.find((target) => target.cage === picked) ?? null;
  const open = (cage: string): void => {
    setStatus({ phase: 'connecting' });
    setPicked(cage);
  };
  const done = snapshot !== null && (picked === null ? targets.length === 0 : status.phase !== 'connecting');

  return (
    <div className="term" data-phase={done ? 'done' : 'loading'}>
      <header className="panel term-head">
        <a className="pixel term-logo" href="#/">
          AGENT WORKS
        </a>
        <span className="term-mute">{t('terminal.back')}</span>
      </header>
      <main className="panel" ref={section}>
        <div className="term-title">
          <h1 className="pixel">{t('terminal.title')}</h1>
          <span className="term-mute">{t('terminal.intro')}</span>
        </div>
        <Targets targets={targets} picked={picked} onPick={open} />
        {snapshot !== null && targets.length === 0 && picked === null ? (
          <p data-testid="term-empty">{t('terminal.empty')}</p>
        ) : null}
        {picked === null ? null : (
          <>
            <div className="term-where">
              <span>
                {current === null
                  ? t('terminal.released')
                  : t('terminal.where', { worker: current.worker, task: current.task })}
              </span>
              <code>/work</code>
            </div>
            <TerminalPane
              key={`${picked}:${attempt}`}
              cage={picked}
              onStatus={setStatus}
              onLeave={() => {
                const find = (selector: string) => section.current?.querySelector<HTMLElement>(selector);
                (find('[aria-pressed="true"]') ?? find('.btn'))?.focus();
              }}
            />
            <StatusLine
              status={status}
              onReopen={() => {
                setStatus({ phase: 'connecting' });
                setAttempt((n) => n + 1);
              }}
            />
          </>
        )}
        <p className="term-mute">{t('terminal.warning')}</p>
        <p className="term-mute">{t('terminal.keys')}</p>
        <p className="term-mute">{t('terminal.noHost')}</p>
      </main>
    </div>
  );
};

export const screen = { id: 'terminal', ready: '.term[data-phase="done"]', Component: TerminalScreen };
