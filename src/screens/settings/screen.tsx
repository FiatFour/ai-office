import { useTranslation } from 'react-i18next';
import { SettingsBody } from './view.tsx';

const Settings = () => {
  const { t } = useTranslation();
  return (
    <main className="set-page">
      <section className="panel set-sheet" aria-labelledby="set-title">
        <div className="set-stripe" />
        <div className="set-head">
          <h1 id="set-title" className="pixel">
            {t('settings.title')} <span>· {t('settings.section')}</span>
          </h1>
          <span className="set-hint">{t('settings.applies')}</span>
          <a className="set-close" href="#/" aria-label={t('settings.close')}>
            ✕
          </a>
        </div>
        <SettingsBody />
      </section>
    </main>
  );
};

export const screen = { id: 'settings', ready: '[data-testid="agent-lang"]:enabled', Component: Settings };
