import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/sarabun/thai-400.css';
import '@fontsource/sarabun/thai-700.css';
import '@fontsource/vt323/latin-400.css';
import './floor.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { fetchSettings } from '../screens/settings/model.ts';
import { App } from './App.tsx';
import { i18n, initI18n, pickLang } from './i18n.ts';

const saved = await fetchSettings().then(
  (settings) => settings.lang,
  () => null,
);
const initial = pickLang(new URLSearchParams(location.search).get('lang'), saved, navigator.language);
await initI18n(initial);
document.documentElement.lang = initial;
i18n.on('languageChanged', (lang) => {
  document.documentElement.lang = lang;
});

const root = document.getElementById('root');
if (root === null) throw new Error('missing #root');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
