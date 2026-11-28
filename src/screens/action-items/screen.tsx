import { useTranslation } from 'react-i18next';
import { useHq } from '../../floor/useHq.ts';
import { ActionItems } from './view.tsx';

const ActionItemsPage = () => {
  const { t } = useTranslation();
  const { snapshot } = useHq();
  return (
    <main className="ai-page panel" data-phase={snapshot === null ? 'loading' : 'done'}>
      <div className="ai-head">
        <h1 className="pixel">{t('action-items.title')}</h1>
        <a className="ai-btn" href="#/" aria-label={t('action-items.close')}>
          ✕
        </a>
      </div>
      {snapshot === null ? null : <ActionItems snapshot={snapshot} search={location.search} />}
    </main>
  );
};

export const screen = { id: 'action-items', ready: '.ai-page[data-phase="done"]', Component: ActionItemsPage };
