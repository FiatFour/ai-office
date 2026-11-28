import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SnapshotLike } from '../../floor/model.ts';
import { fetchBrief, newestOnly, type Page } from '../merge-brief/model.ts';
import { briefHref } from '../prs/model.ts';
import {
  CATEGORY,
  type Category,
  type Command,
  commandsOf,
  FILTERS,
  type Filter,
  send,
  shown,
  type Ticket,
  ticketsOf,
} from './model.ts';
import './action-items.css';

/** Stamps stay in English in every language, as on the canvas. */
const STAMPS: Record<Category | 'paused', string> = {
  website: 'WEBSITE',
  decision: 'DECISION',
  key: 'API KEY',
  review: 'REVIEW',
  paused: 'PAUSED',
};

export const ShortBrief = ({ page }: { page: Page }) => {
  const { t } = useTranslation();
  if (page.phase === 'loading') return <p className="ai-mute">{t('action-items.brief.loading')}</p>;
  if (page.phase !== 'read' || page.answer.state !== 'brief')
    return <p className="ai-mute">{t('action-items.brief.none')}</p>;
  const { brief } = page.answer;
  const lines = brief.files.state === 'collected' ? brief.files : null;
  const rows: readonly [string, string][] = [
    ['risk', brief.risk === null ? t('action-items.brief.noRisk') : `${brief.risk.level} · ${brief.risk.reason}`],
    [
      'changed',
      lines === null
        ? t('action-items.brief.noFiles')
        : [
            t('action-items.brief.files', { count: lines.count }),
            ...(lines.added === null || lines.deleted === null ? [] : [`+${lines.added} −${lines.deleted}`]),
          ].join(' · '),
    ],
    ['tests', brief.checks.map((check) => check.name).join(', ')],
    ['review', `${brief.approvals.by.join(', ')} ✓ · ${t('action-items.brief.rounds', { count: brief.rounds })}`],
    [
      'before',
      brief.beforeMerge.state === 'collected' ? brief.beforeMerge.lines.join(' ') : t('action-items.brief.noStep'),
    ],
    [
      'check',
      brief.howToCheck.state === 'collected' ? brief.howToCheck.lines.join(' ') : t('action-items.brief.noCheck'),
    ],
  ];
  return (
    <dl className="ai-brief" data-testid="short-brief">
      {rows.map(([id, value]) => (
        <div key={id} data-brief-row={id}>
          {/* i18n-keys: action-items.brief.row.risk action-items.brief.row.changed action-items.brief.row.tests action-items.brief.row.review action-items.brief.row.before action-items.brief.row.check */}
          <dt>{t(`action-items.brief.row.${id}`)}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

/** Reads the brief again on every push from HQ. HQ reuses one host read while its facts about the PR stay the same. */
const LiveBrief = ({ task, push }: { task: string; push: unknown }) => {
  const [page, setPage] = useState<Page>({ phase: 'loading' });
  const read = useMemo(() => newestOnly(() => fetchBrief(task), setPage), [task]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `push` is why this runs again
  useEffect(() => {
    void read();
  }, [read, push]);
  return <ShortBrief page={page} />;
};

const Body = ({ ticket }: { ticket: Ticket }) => {
  const { t } = useTranslation();
  if (ticket.kind === 'website')
    return (
      <>
        <p>{t('action-items.kind.website', { site: ticket.site })}</p>
        <p className="ai-mute">{t('action-items.tries', { count: ticket.count })}</p>
        {ticket.allow ? null : <p className="ai-refused">{t('action-items.noAllow')}</p>}
        {ticket.paused ? <p className="ai-mute">{t('action-items.stillPaused', { name: ticket.worker })}</p> : null}
      </>
    );
  if (ticket.kind === 'paused')
    return (
      <>
        <p>{t('action-items.kind.paused', { name: ticket.worker })}</p>
        {ticket.last === null ? null : (
          <p className="ai-mute">
            {t('action-items.lastBlocked')} <code>{ticket.last}</code>
          </p>
        )}
      </>
    );
  if (ticket.kind === 'ready_to_merge') return <p>{t('action-items.kind.ready_to_merge', { task: ticket.task })}</p>;
  return (
    <>
      {/* i18n-keys: action-items.kind.closed_unmerged action-items.kind.round_limit action-items.kind.checks_failed action-items.kind.alert action-items.kind.job_failed */}
      <p>{t(`action-items.kind.${ticket.kind}`, { task: ticket.task ?? '', detail: ticket.detail })}</p>
      {ticket.ref === null ? null : <code>{ticket.ref}</code>}
    </>
  );
};

export interface BoardProps {
  readonly tickets: readonly Ticket[];
  readonly filter: Filter;
  readonly onFilter: (filter: Filter) => void;
  readonly onRun: (ticket: Ticket, command: Command) => void;
  /** The tickets with a request in flight. */
  readonly busy: ReadonlySet<string>;
  readonly errors: Readonly<Record<string, string>>;
  readonly search: string;
  readonly brief: (task: string) => ReactNode;
}

export const Board = ({ tickets, filter, onFilter, onRun, busy, errors, search, brief }: BoardProps) => {
  const { t } = useTranslation();
  const list = shown(tickets, filter);
  return (
    <div className="ai">
      <p className="ai-mute">{t('action-items.subtitle')}</p>
      <fieldset className="ai-filters">
        <legend className="sr-only">{t('action-items.filterLabel')}</legend>
        {FILTERS.map((id) => (
          <button
            key={id}
            type="button"
            className="ai-filter"
            aria-pressed={filter === id}
            data-filter={id}
            onClick={() => onFilter(id)}
          >
            {/* i18n-keys: action-items.filter.all action-items.filter.website action-items.filter.decision action-items.filter.key action-items.filter.review */}
            {t(`action-items.filter.${id}`)} · {shown(tickets, id).length}
          </button>
        ))}
      </fieldset>
      {list.length === 0 ? (
        <div className="ai-empty" data-testid="ai-empty">
          {tickets.length === 0 ? <b className="pixel">{t('action-items.allClear')}</b> : null}
          <span>
            {/* i18n-keys: action-items.empty.all action-items.empty.website action-items.empty.decision action-items.empty.key action-items.empty.review */}
            {t(`action-items.empty.${tickets.length === 0 && filter !== 'key' ? 'all' : filter}`)}
          </span>
        </div>
      ) : (
        <ul className="tickets">
          {list.map((ticket) => {
            const tone = ticket.kind === 'paused' ? 'paused' : CATEGORY[ticket.kind];
            const error = errors[ticket.key];
            return (
              <li key={ticket.key} className="ticket" data-ticket={ticket.key} data-tone={tone}>
                <div className="ai-top">
                  <span className="pixel ai-stamp">{STAMPS[tone]}</span>
                  {ticket.worker === null ? null : (
                    <span>
                      {t('action-items.from')} <b>{ticket.worker}</b>
                    </span>
                  )}
                </div>
                <Body ticket={ticket} />
                {ticket.kind === 'ready_to_merge' ? brief(ticket.task) : null}
                <div className="ai-buttons">
                  {ticket.kind === 'ready_to_merge' ? (
                    <a className="ai-btn ai-primary" href={briefHref(search, ticket.task)} data-testid="action-brief">
                      {t('action-items.openBrief')}
                    </a>
                  ) : null}
                  {commandsOf(ticket).map((command) => (
                    <button
                      key={command.op}
                      type="button"
                      className={`ai-btn${command.op === 'dismiss' ? '' : ' ai-go'}`}
                      data-op={command.op}
                      disabled={busy.has(ticket.key)}
                      onClick={() => onRun(ticket, command)}
                    >
                      {/* i18n-keys: action-items.op.allow action-items.op.dismiss action-items.op.resume */}
                      {t(`action-items.op.${command.op}`)}
                    </button>
                  ))}
                  {'url' in ticket && ticket.url !== null ? (
                    <a className="ai-btn" href={ticket.url} rel="noreferrer" target="_blank">
                      {t('action-items.openHost')}
                    </a>
                  ) : null}
                </div>
                {error === undefined ? null : (
                  <p className="ai-refused" role="alert">
                    {t('action-items.failed', { error })}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

/** The list and its requests. The floor's drawer and the `#/action-items` page both show it. */
export const ActionItems = ({ snapshot, search }: { snapshot: SnapshotLike; search: string }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const run = async (ticket: Ticket, command: Command): Promise<void> => {
    setBusy((held) => new Set(held).add(ticket.key));
    setErrors(({ [ticket.key]: _, ...rest }) => rest);
    const error = await send(command);
    if (error !== null) setErrors((held) => ({ ...held, [ticket.key]: error }));
    setBusy((held) => new Set([...held].filter((key) => key !== ticket.key)));
  };
  return (
    <Board
      tickets={ticketsOf(snapshot)}
      filter={filter}
      onFilter={setFilter}
      onRun={(ticket, command) => void run(ticket, command)}
      busy={busy}
      errors={errors}
      search={search}
      brief={(task) => <LiveBrief task={task} push={snapshot} />}
    />
  );
};
