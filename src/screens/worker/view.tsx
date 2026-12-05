import { useTranslation } from 'react-i18next';
import { panelOf } from '../../floor/model.ts';
import { HAIR, SHIRTS, SKIN } from '../../floor/Scene.tsx';
import type { Command } from '../action-items/model.ts';
import type { Status } from '../terminal/model.ts';
import { TerminalPane } from '../terminal/pane.tsx';
import { StatusLine } from '../terminal/view.tsx';
import { type Note, type SiteRow, TABS, type Tab, type WorkerFile } from './model.ts';

export const Portrait = ({ position, asleep }: { position: number; asleep: boolean }) => {
  const slot = position - 1;
  const [shirt, hair, skin] = [SHIRTS[slot] ?? '#78909c', HAIR[slot] ?? '#4a2f27', SKIN[slot] ?? '#e0a878'];
  return (
    <svg width="144" height="144" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="3" y="1" width="10" height="3" fill="#ffca28" />
      <rect x="2" y="4" width="12" height="1" fill="#c79a00" />
      <rect x="3" y="5" width="1" height="3" fill={hair} />
      <rect x="12" y="5" width="1" height="3" fill={hair} />
      <rect x="4" y="5" width="8" height="5" fill={skin} />
      <rect x="6" y={asleep ? 7.5 : 7} width="1" height={asleep ? 0.5 : 1} fill="#1f2328" />
      <rect x="9" y={asleep ? 7.5 : 7} width="1" height={asleep ? 0.5 : 1} fill="#1f2328" />
      <rect x="3" y="10" width="10" height="5" fill={shirt} />
      <rect x="3" y="12" width="10" height="1" fill="#fff59d" />
    </svg>
  );
};

export const Stats = ({ file }: { file: WorkerFile }) => {
  const { t } = useTranslation();
  return (
    <section className="panel wk-stats" aria-label={t('worker.stats.title')}>
      <h2 className="pixel">{t('worker.stats.title')}</h2>
      <dl>
        <dt>{t('worker.stats.energy')}</dt>
        <dd data-testid="worker-energy">{t('worker.stats.energyNone')}</dd>
        <dt>{t('worker.stats.tokens')}</dt>
        <dd data-testid="worker-tokens">
          {file.tokens === null
            ? t('worker.stats.tokensNone')
            : t('worker.stats.tokensUsed', { input: file.tokens.input, output: file.tokens.output })}
        </dd>
        <dt>{t('worker.stats.rounds')}</dt>
        <dd>{file.order?.rounds ?? t('worker.none')}</dd>
      </dl>
    </section>
  );
};

export const TabBar = ({
  tab,
  counts,
  onPick,
}: {
  tab: Tab;
  counts: Readonly<Record<Tab, number>>;
  onPick: (tab: Tab) => void;
}) => {
  const { t } = useTranslation();
  const move = (event: React.KeyboardEvent, at: number): void => {
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: TABS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const to = TABS[(next + TABS.length) % TABS.length];
    if (to === undefined) return;
    onPick(to);
    document.getElementById(`wk-tab-${to}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={t('worker.tabs.label')} className="wk-tabs">
      {TABS.map((one, at) => (
        <button
          key={one}
          id={`wk-tab-${one}`}
          type="button"
          role="tab"
          aria-selected={one === tab}
          aria-controls="wk-panel"
          tabIndex={one === tab ? 0 : -1}
          className={`btn${one === tab ? ' on' : ''}`}
          data-tab={one}
          onClick={() => onPick(one)}
          onKeyDown={(event) => move(event, at)}
        >
          {/* i18n-keys: worker.tabs.terminal worker.tabs.order worker.tabs.sandbox worker.tabs.messages */}
          {t(`worker.tabs.${one}`)}
          {counts[one] > 0 ? ` · ${counts[one]}` : ''}
        </button>
      ))}
    </div>
  );
};

export const TerminalTab = ({
  file,
  picked,
  attempt,
  status,
  onPick,
  onStatus,
  onReopen,
}: {
  file: WorkerFile;
  picked: string | null;
  attempt: number;
  status: Status;
  onPick: (cage: string) => void;
  onStatus: (status: Status) => void;
  onReopen: () => void;
}) => {
  const { t } = useTranslation();
  const current = file.cages.find((cage) => cage.cage === picked) ?? file.cages[0] ?? null;
  if (current === null) return <p data-testid="worker-no-cage">{t('worker.terminal.none', { worker: file.name })}</p>;
  return (
    <>
      {file.cages.length > 1 ? (
        <fieldset className="wk-chips">
          <legend className="sr-only">{t('worker.terminal.pick')}</legend>
          {file.cages.map((cage) => (
            <button
              key={cage.cage}
              type="button"
              className={`btn${cage.cage === current.cage ? ' on' : ''}`}
              aria-pressed={cage.cage === current.cage}
              data-cage={cage.cage}
              onClick={() => onPick(cage.cage)}
            >
              {cage.task}
            </button>
          ))}
        </fieldset>
      ) : null}
      <div className="wk-where">
        <span>{t('worker.terminal.where', { task: current.task })}</span>
        <code>/work</code>
      </div>
      <TerminalPane
        key={`${current.cage}:${attempt}`}
        cage={current.cage}
        onStatus={onStatus}
        onLeave={() => document.getElementById('wk-tab-terminal')?.focus()}
      />
      <StatusLine status={status} onReopen={onReopen} />
      <p className="wk-mute">{t('worker.terminal.warning')}</p>
    </>
  );
};

const CHECK_STATE = { success: 'passed', failure: 'failed', pending: 'running' } as const;

export const OrderTab = ({ file }: { file: WorkerFile }) => {
  const { t } = useTranslation();
  const { order } = file;
  if (order === null) return <p data-testid="worker-no-order">{t('worker.order.none')}</p>;
  return (
    <article className="wk-order" data-testid="worker-order">
      <h3 className="pixel">{order.task}</h3>
      <dl>
        <dt>{t('worker.order.station')}</dt>
        <dd data-testid="worker-order-station">
          {/* i18n-keys: floor.station.ORDER floor.station.CODE floor.station.TEST floor.station.QC floor.station.SHIP */}
          {file.station === null ? t('worker.none') : t(`floor.station.${panelOf(file.station)}`)}
        </dd>
        <dt>{t('worker.order.shipment')}</dt>
        <dd>{order.shipment}</dd>
        <dt>{t('worker.order.branch')}</dt>
        <dd>{order.branch === null ? t('worker.order.noBranch') : <code>{order.branch}</code>}</dd>
        <dt>{t('worker.order.pr')}</dt>
        <dd>
          {order.pr === null
            ? t('worker.order.noPr')
            : t('worker.order.prState', { number: order.pr.number, state: order.pr.state })}
        </dd>
      </dl>
      <h4>{t('worker.order.checks')}</h4>
      {order.checks.length === 0 ? (
        <p className="wk-mute">{t('worker.order.noChecks')}</p>
      ) : (
        <ul>
          {order.checks.map((check) => (
            <li key={check.name} data-check={check.name} data-state={check.state}>
              <code>{check.name}</code>{' '}
              {/* i18n-keys: worker.order.check.passed worker.order.check.failed worker.order.check.running */}
              {t(`worker.order.check.${CHECK_STATE[check.state]}`)}
            </li>
          ))}
        </ul>
      )}
      <h4>{t('worker.order.doneWhen')}</h4>
      <p className="wk-mute">{t('worker.order.doneWhenNone')}</p>
    </article>
  );
};

export const SandboxTab = ({
  file,
  onRun,
  failed,
}: {
  file: WorkerFile;
  onRun: (command: Command) => void;
  failed: string | null;
}) => {
  const { t } = useTranslation();
  return (
    <>
      <p className="wk-mute">{t('worker.sandbox.intro', { worker: file.name })}</p>
      {file.paused ? (
        <p className="wk-paused" role="status" data-testid="worker-paused">
          {t('worker.sandbox.paused')} <a href="#/action-items">{t('worker.sandbox.pausedLink')}</a>
        </p>
      ) : null}
      {failed === null ? null : <p role="alert">{t('worker.sandbox.failed', { why: failed })}</p>}
      {file.sites.length === 0 ? (
        <p data-testid="worker-no-sites">{t('worker.sandbox.none')}</p>
      ) : (
        <table className="wk-sites">
          <thead>
            <tr>
              <th scope="col">{t('worker.sandbox.site')}</th>
              <th scope="col">{t('worker.sandbox.tries')}</th>
              <th scope="col">{t('worker.sandbox.state')}</th>
              <th scope="col">
                <span className="sr-only">{t('worker.sandbox.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {file.sites.map((site) => (
              <SiteLine key={site.site} site={site} onRun={onRun} />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};

const SiteLine = ({ site, onRun }: { site: SiteRow; onRun: (command: Command) => void }) => {
  const { t } = useTranslation();
  return (
    <tr data-site={site.site} data-state={site.state}>
      <td>
        <code>{site.site}</code>
      </td>
      <td>{site.tries}</td>
      <td>
        <span className={`wk-state ${site.state}`}>
          {/* i18n-keys: worker.sandbox.blocked worker.sandbox.noItem */}
          {t(`worker.sandbox.${site.state}`)}
        </span>
      </td>
      <td>
        {site.commands.map((command) => (
          <button
            key={command.op}
            type="button"
            className={`btn small${command.op === 'allow' ? ' gold' : ''}`}
            data-op={command.op}
            onClick={() => onRun(command)}
          >
            {/* i18n-keys: worker.sandbox.op.allow worker.sandbox.op.dismiss worker.sandbox.op.resume */}
            {t(`worker.sandbox.op.${command.op}`)}
          </button>
        ))}
      </td>
    </tr>
  );
};

export const MessagesTab = ({ notes, lang }: { notes: readonly Note[]; lang: string }) => {
  const { t } = useTranslation();
  if (notes.length === 0) return <p data-testid="worker-no-notes">{t('worker.messages.none')}</p>;
  return (
    <>
      <p className="wk-mute">{t('worker.messages.intro')}</p>
      <ol className="wk-notes">
        {notes.map((note) => (
          <li key={note.key} data-kind={note.kind}>
            <span className="pixel">
              {note.from.toUpperCase()}
              {note.at === null
                ? ''
                : ` · ${new Date(note.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}`}
            </span>
            <span>
              {note.kind === 'refused'
                ? t('worker.messages.refused', { what: note.text })
                : // i18n-keys: worker.messages.verdict.approve worker.messages.verdict.changes worker.messages.verdict.comment
                  t(`worker.messages.verdict.${note.text}`)}
            </span>
          </li>
        ))}
      </ol>
      <p className="wk-mute">{t('worker.messages.noSend')}</p>
    </>
  );
};
