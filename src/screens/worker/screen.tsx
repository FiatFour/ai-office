import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { floorView, panelOf, typing } from '../../floor/model.ts';
import { useHq } from '../../floor/useHq.ts';
import { type Command, send } from '../action-items/model.ts';
import type { Status } from '../terminal/model.ts';
import { fileOf, floorHref, type Tab, tabOf, type WorkerFile, workerForKey, workerHref, workerOf } from './model.ts';
import { MessagesTab, OrderTab, Portrait, SandboxTab, Stats, TabBar, TerminalTab } from './view.tsx';
import './worker.css';

const SandboxPanel = ({ file }: { file: WorkerFile }) => {
  const [failed, setFailed] = useState<string | null>(null);
  const run = async (command: Command): Promise<void> => setFailed(await send(command));
  return <SandboxTab file={file} onRun={(command) => void run(command)} failed={failed} />;
};

const WorkerScreen = () => {
  const { t, i18n } = useTranslation();
  const { snapshot } = useHq();
  const [name, setName] = useState(() => workerOf(location.search));
  const [tab, setTab] = useState<Tab>(() => tabOf(new URLSearchParams(location.search).get('tab')));
  const [picked, setPicked] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>({ phase: 'connecting' });
  const view = useMemo(() => (snapshot === null ? null : floorView(snapshot)), [snapshot]);
  const names = useMemo(() => view?.workers.map((worker) => worker.name) ?? [], [view]);
  const file = snapshot === null || view === null || name === null ? null : fileOf(snapshot, name, view);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const next = workerForKey(event.key, names);
      // The open worker's own key must not reset its terminal, which stays mounted and would never report again.
      if (next === null || next === name) return;
      setName(next);
      setPicked(null);
      setStatus({ phase: 'connecting' });
      history.replaceState(null, '', workerHref(location.search, next, tab));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [names, name, tab]);

  const pickTab = (next: Tab): void => {
    setTab(next);
    if (name !== null) history.replaceState(null, '', workerHref(location.search, name, next));
  };
  const counts = {
    terminal: file?.cages.length ?? 0,
    order: 0,
    sandbox: file?.sites.filter((site) => site.state === 'blocked').length ?? 0,
    messages: file?.notes.length ?? 0,
  };
  const waiting = tab === 'terminal' && file !== null && file.cages.length > 0 && status.phase === 'connecting';
  const done = snapshot !== null && !waiting;

  return (
    <div className="wk" data-phase={done ? 'done' : 'loading'}>
      <header className="wk-head">
        <a className="btn" href={floorHref(location.search)}>
          {t('worker.back')}
        </a>
        <span className="pixel wk-title">{t('worker.title')}</span>
      </header>
      {snapshot === null ? null : file === null ? (
        <main className="panel" data-testid="worker-missing">
          <h1 className="pixel">{t('worker.title')}</h1>
          <p>{name === null ? t('worker.pick') : t('worker.unknown', { worker: name })}</p>
          <ul className="wk-chips">
            {names.map((one, at) => (
              <li key={one}>
                <a className="btn" href={workerHref(location.search, one)}>
                  {at + 1} · {one}
                </a>
              </li>
            ))}
          </ul>
        </main>
      ) : (
        <div className="wk-body" data-worker={file.name}>
          <aside className="wk-side">
            <section className="panel wk-profile" aria-label={t('worker.profile')}>
              <div className="wk-portrait">
                <Portrait position={file.position} asleep={file.mood === 'break'} />
              </div>
              <h1 className="pixel">{file.name.toUpperCase()}</h1>
              <div className="wk-chiprow">
                <span className="wk-chip" data-mood={file.mood} data-testid="worker-mood">
                  {/* i18n-keys: floor.mood.working floor.mood.needs floor.mood.qc floor.mood.break */}
                  {t(`floor.mood.${file.mood}`)}
                </span>
                <span
                  className="wk-chip station"
                  data-testid="worker-station"
                  data-station={file.station ?? 'none'}
                  data-task={file.task ?? ''}
                >
                  {/* i18n-keys: floor.station.ORDER floor.station.CODE floor.station.TEST floor.station.QC floor.station.SHIP */}
                  {file.station === null ? t('worker.none') : t(`floor.station.${panelOf(file.station)}`)}
                </span>
                {file.stamp === null ? null : <span className="wk-chip stamp">{file.stamp}</span>}
              </div>
              <p className="wk-task" data-testid="worker-task">
                {file.task ?? t('worker.none')}
              </p>
              <p className="wk-mute">{t('worker.keys', { position: file.position })}</p>
            </section>
            <Stats file={file} />
          </aside>
          <main className="panel wk-main" aria-label={t('worker.tabs.label')}>
            <TabBar tab={tab} counts={counts} onPick={pickTab} />
            <section id="wk-panel" role="tabpanel" aria-labelledby={`wk-tab-${tab}`} className="wk-panel">
              {tab === 'terminal' ? (
                <TerminalTab
                  file={file}
                  picked={picked}
                  attempt={attempt}
                  status={status}
                  onPick={(cage) => {
                    setStatus({ phase: 'connecting' });
                    setPicked(cage);
                  }}
                  onStatus={setStatus}
                  onReopen={() => {
                    setStatus({ phase: 'connecting' });
                    setAttempt((n) => n + 1);
                  }}
                />
              ) : tab === 'order' ? (
                <OrderTab file={file} />
              ) : tab === 'sandbox' ? (
                // A new key per worker, so what HQ refused on one file is not said on the next.
                <SandboxPanel key={file.name} file={file} />
              ) : (
                <MessagesTab notes={file.notes} lang={i18n.language} />
              )}
            </section>
          </main>
        </div>
      )}
    </div>
  );
};

export const screen = { id: 'worker', ready: '.wk[data-phase="done"]', Component: WorkerScreen };
