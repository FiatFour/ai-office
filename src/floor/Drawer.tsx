import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionItems } from '../screens/action-items/view.tsx';
import { SettingsBody } from '../screens/settings/view.tsx';
import type { FloorView } from './model.ts';
import type { Hq } from './useHq.ts';

export const Drawer = ({
  kind,
  view,
  hq,
  onClose,
}: {
  kind: 'actions' | 'debug' | 'settings';
  view: FloorView;
  hq: Hq;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    close.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  // i18n-keys: floor.actions.title floor.debug.title floor.settings.title
  const title = t(`floor.${kind}.title`);
  return (
    <div className="dim">
      <section
        className={`drawer panel${kind === 'settings' ? ' wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={`drawer-${kind}`}
      >
        <div className="row">
          <h2 className="pixel">{title}</h2>
          <button ref={close} type="button" className="btn small" aria-label={t('floor.hud.close')} onClick={onClose}>
            ✕
          </button>
        </div>
        {kind === 'settings' ? (
          <SettingsBody />
        ) : kind === 'actions' ? (
          hq.snapshot === null ? null : (
            <ActionItems snapshot={hq.snapshot} search={location.search} />
          )
        ) : (
          <dl className="debug">
            <dt>{t('floor.debug.socket')}</dt>
            <dd>{hq.open ? t('floor.debug.socketOpen') : t('floor.debug.socketClosed')}</dd>
            <dt>{t('floor.debug.rev')}</dt>
            <dd data-testid="debug-rev">{view.rev}</dd>
            <dt>{t('floor.debug.mode')}</dt>
            <dd>{hq.demo === null ? t('floor.debug.modeLive') : t('floor.debug.modeDemo')}</dd>
            {hq.demo === null ? null : (
              <>
                <dt>{t('floor.debug.source')}</dt>
                <dd>{hq.demo.source}</dd>
                <dt>{t('floor.debug.events')}</dt>
                <dd>
                  {hq.demo.replayed} / {hq.demo.total}
                </dd>
              </>
            )}
            <dt>{t('floor.debug.boxes')}</dt>
            <dd>{view.boxes.length}</dd>
          </dl>
        )}
      </section>
    </div>
  );
};
