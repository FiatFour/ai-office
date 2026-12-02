import { useTranslation } from 'react-i18next';
import type { Status, Target } from './model.ts';

export const Targets = ({
  targets,
  picked,
  onPick,
}: {
  targets: readonly Target[];
  picked: string | null;
  onPick: (cage: string) => void;
}) => {
  const { t } = useTranslation();
  // A worker with two cages needs the task on the chip to tell them apart.
  const twice = (worker: string): boolean => targets.filter((target) => target.worker === worker).length > 1;
  return (
    <fieldset className="term-targets">
      <legend className="sr-only">{t('terminal.openIn')}</legend>
      {targets.map((target) => (
        <button
          key={target.cage}
          type="button"
          className={`btn${target.cage === picked ? ' on' : ''}`}
          data-cage={target.cage}
          aria-pressed={target.cage === picked}
          onClick={() => onPick(target.cage)}
        >
          {twice(target.worker) ? `${target.worker} · ${target.task}` : target.worker}
        </button>
      ))}
    </fieldset>
  );
};

export const StatusLine = ({ status, onReopen }: { status: Status; onReopen: () => void }) => {
  const { t } = useTranslation();
  return (
    <div className="term-status" data-status={status.phase === 'closed' ? status.why : status.phase}>
      <span role="status">
        {status.phase === 'closed'
          ? // i18n-keys: terminal.closed.ended terminal.closed.stopped terminal.closed.unknown terminal.closed.busy terminal.closed.failed terminal.closed.lost
            t(`terminal.closed.${status.why}`)
          : // i18n-keys: terminal.status.connecting terminal.status.live
            t(`terminal.status.${status.phase}`)}
      </span>
      {status.phase === 'closed' ? (
        <button type="button" className="btn gold" data-testid="term-reopen" onClick={onReopen}>
          {t('terminal.reopen')}
        </button>
      ) : null}
    </div>
  );
};
