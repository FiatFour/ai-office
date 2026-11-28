import { isLang, LANGS, type Lang, type UserSettings } from '@agent-works/core/lang';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchSettings, SECTIONS, saveSettings } from './model.ts';
import './settings.css';

type Failure = 'notLoaded' | 'notSaved';

const useAgentLang = () => {
  const [agentLang, setAgentLang] = useState<Lang | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  useEffect(() => {
    fetchSettings().then(
      (settings) => setAgentLang(settings.agentLang),
      () => setFailure('notLoaded'),
    );
  }, []);
  const save = (patch: Partial<UserSettings>): void => {
    saveSettings(patch).then(
      (settings) => {
        setAgentLang(settings.agentLang);
        setFailure(null);
      },
      () => setFailure('notSaved'),
    );
  };
  return { agentLang, failure, save };
};

const Project = () => {
  const { t, i18n } = useTranslation();
  const { agentLang, failure, save } = useAgentLang();
  return (
    <div className="set-content">
      <p className="set-intro">{t('settings.intro')}</p>
      <h3 className="pixel set-label">{t('settings.language')}</h3>
      <div className="set-row">
        <span className="set-text">
          <b>{t('settings.screen.name')}</b>
          <span className="set-hint">{t('settings.screen.hint')}</span>
        </span>
        <fieldset className="set-seg">
          <legend className="sr-only">{t('settings.screen.name')}</legend>
          {/* The canvas puts TH first. */}
          {[...LANGS].reverse().map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === i18n.language}
              data-testid={`lang-${code}`}
              onClick={() => {
                void i18n.changeLanguage(code);
                save({ lang: code });
              }}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="set-row">
        <span className="set-text">
          <b>{t('settings.agent.name')}</b>
          <span className="set-hint">{t('settings.agent.hint')}</span>
          <span className="set-hint">{t('settings.agent.pending')}</span>
        </span>
        <select
          aria-label={t('settings.agent.name')}
          data-testid="agent-lang"
          disabled={agentLang === null}
          value={agentLang ?? 'en'}
          onChange={(event) => {
            const next = event.target.value;
            if (isLang(next)) save({ agentLang: next });
          }}
        >
          {LANGS.map((code) => (
            <option key={code} value={code}>
              {/* i18n-keys: settings.agent.en settings.agent.th */}
              {t(`settings.agent.${code}`)}
            </option>
          ))}
        </select>
      </div>
      {failure === null ? null : (
        <p className="set-failure" role="alert">
          {/* i18n-keys: settings.notLoaded settings.notSaved */}
          {t(`settings.${failure}`)}
        </p>
      )}
      <div className="set-preview">
        <span className="set-hint">{t('settings.preview.title')}</span>
        <span>{t('settings.preview.merge')}</span>
        <span>{t('settings.preview.website')}</span>
        <span>{t('settings.preview.preflight')}</span>
      </div>
    </div>
  );
};

/** The section nav and the open section. The floor puts it in a drawer, `#/settings` on a page of its own. */
export const SettingsBody = () => {
  const { t } = useTranslation();
  return (
    <div className="set">
      <nav className="set-nav" aria-label={t('settings.nav')}>
        {SECTIONS.map((section) =>
          section.built ? (
            <a key={section.id} href="#/settings" aria-current="page" data-section={section.id}>
              {/* i18n-keys: settings.sections.project settings.sections.sandbox settings.sections.workflow settings.sections.lines */}
              <b>{t(`settings.sections.${section.id}`)}</b>
              <span>{t('settings.sections.projectHint')}</span>
            </a>
          ) : (
            <span key={section.id} className="set-later" data-section={section.id}>
              {/* i18n-keys: settings.sections.project settings.sections.sandbox settings.sections.workflow settings.sections.lines */}
              <b>{t(`settings.sections.${section.id}`)}</b>
              <span>{t('settings.sections.later')}</span>
            </span>
          ),
        )}
      </nav>
      <Project />
    </div>
  );
};
