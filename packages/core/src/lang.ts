export const LANGS = ['en', 'th'] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

export const langFromLocale = (locale: string | undefined): Lang =>
  locale?.toLowerCase().startsWith('th') ? 'th' : 'en';

/** What `/api/settings` answers. Both belong to the person at this computer, never to a factory. */
export interface UserSettings {
  /** The language of the screens. */
  readonly lang: Lang;
  /** The language agents are asked to write in. */
  readonly agentLang: Lang;
}
