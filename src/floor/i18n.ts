import { isLang, type Lang, langFromLocale } from '@agent-works/core/lang';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/** `?lang=` is a one-off ask of this page, `saved` is what HQ keeps for the person, the browser locale covers a page with no HQ answer. */
export const pickLang = (asked: string | null, saved: string | null, locale: string | undefined): Lang =>
  [asked, saved].find(isLang) ?? langFromLocale(locale);

export type Tree = { readonly [key: string]: string | Tree };

const LOCALE_FILE = /\/locales\/([a-z]+)\/([\w-]+)\.json$/;

/** Each `locales/<lang>/<namespace>.json` becomes the subtree `<namespace>` of that language, so keys read `<namespace>.<key>`. */
export const buildResources = (files: Readonly<Record<string, Tree>>): Record<string, { translation: Tree }> => {
  const out: Record<string, Record<string, Tree>> = {};
  for (const [path, tree] of Object.entries(files)) {
    const match = LOCALE_FILE.exec(path);
    if (match === null) throw new Error(`not a locale file: ${path}`);
    const [, lang = '', namespace = ''] = match;
    out[lang] = { ...out[lang], [namespace]: tree };
  }
  return Object.fromEntries(Object.entries(out).map(([lang, translation]) => [lang, { translation }]));
};

const files = import.meta.glob<Tree>('../locales/*/*.json', { eager: true, import: 'default' });

export const initI18n = (lang: Lang) =>
  i18n.use(initReactI18next).init({
    resources: buildResources(files),
    lng: lang,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });

export { i18n };
