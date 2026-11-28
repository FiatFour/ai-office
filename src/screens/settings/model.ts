import { isLang, type UserSettings } from '@agent-works/core/lang';

/** The sections of v1. Only a built one is a link, so a later ticket turns its own entry on. */
export const SECTIONS = [
  { id: 'project', built: true },
  { id: 'sandbox', built: false },
  { id: 'workflow', built: false },
  { id: 'lines', built: false },
] as const;

export const parseSettings = (body: unknown): UserSettings => {
  const { lang, agentLang } = (body ?? {}) as Record<string, unknown>;
  if (!isLang(lang) || !isLang(agentLang)) throw new Error('HQ answered settings this page does not understand');
  return { lang, agentLang };
};

const ask = async (init: RequestInit): Promise<UserSettings> => {
  const res = await fetch('/api/settings', { ...init, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`/api/settings answered ${res.status}`);
  return parseSettings(await res.json());
};

export const fetchSettings = (): Promise<UserSettings> => ask({});

export const saveSettings = (patch: Partial<UserSettings>): Promise<UserSettings> =>
  ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) });
