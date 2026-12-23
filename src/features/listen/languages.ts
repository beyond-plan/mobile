/**
 * The languages Tomo Listen can translate INTO: the 13 output languages of OpenAI's gpt-realtime-translate
 * (checked against its documentation 2026-12-24). Any of 70+ spoken languages is understood. The `code` format
 * must be confirmed against the live API before the provider is switched on.
 */
export type ListenLanguage = { code: string; label: string };

export const LISTEN_LANGUAGES: readonly ListenLanguage[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'it', label: 'Italian' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ru', label: 'Russian' },
  { code: 'zh', label: 'Chinese' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'id', label: 'Indonesian' },
  { code: 'vi', label: 'Vietnamese' },
];

export const DEFAULT_LISTEN_LANGUAGE = LISTEN_LANGUAGES[0];

export const languageByCode = (code: string): ListenLanguage => LISTEN_LANGUAGES.find((l) => l.code === code) ?? DEFAULT_LISTEN_LANGUAGE;
