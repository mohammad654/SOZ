/**
 * The only list of languages in the whole frontend. A fifth language needs one line here and
 * one JSON file in public/i18n; nothing else changes (R12.1).
 *
 * D-01: the fourth language is English.
 * D-02: Kurmanji is written in Latin script and is shown left to right. If the client means
 *       Sorani, or Kurmanji in Arabic script, set dir to 'rtl' here and supply the texts.
 * D-03: English uses graphite as its cloth colour.
 */
export interface Language {
  /** The code in the address: /nl/boeken */
  readonly code: string;
  /** The name of the language in that language itself. */
  readonly ownName: string;
  readonly dir: 'ltr' | 'rtl';
  /** The value of data-theme on <html>, which chooses the cloth colour. */
  readonly theme: string;
  /** For Intl: dates, numbers and prices. */
  readonly locale: string;
}

export const LANGUAGES: readonly Language[] = [
  { code: 'nl', ownName: 'Nederlands', dir: 'ltr', theme: 'nl', locale: 'nl-NL' },
  { code: 'ku', ownName: 'Kurdî (kurmancî)', dir: 'ltr', theme: 'ku', locale: 'ku-TR' },
  { code: 'ar', ownName: 'العربية', dir: 'rtl', theme: 'ar', locale: 'ar-EG' },
  { code: 'en', ownName: 'English', dir: 'ltr', theme: 'en', locale: 'en-GB' },
];

export const DEFAULT_LANGUAGE = 'nl';

/**
 * The language a missing word is taken from: English, which is the file that is kept complete
 * (§6 of the instructions, and the same order the server uses for a text in several languages).
 * It also keeps an English page to one file, instead of carrying a second dictionary it never
 * shows.
 */
export const FALLBACK_LANGUAGE = 'en';

export const LANGUAGE_CODES: readonly string[] = LANGUAGES.map((language) => language.code);

function findLanguage(code: string | null | undefined): Language | undefined {
  return LANGUAGES.find((language) => language.code === code);
}

export function languageOrDefault(code: string | null | undefined): Language {
  return findLanguage(code) ?? LANGUAGES[0];
}

/** The language of a visitor who comes to / without choosing one. */
export function preferredLanguage(accepted: readonly string[]): string {
  for (const tag of accepted) {
    const base = tag.toLowerCase().split('-')[0];
    const found = LANGUAGES.find((language) => language.code === base);
    if (found) {
      return found.code;
    }
  }
  return DEFAULT_LANGUAGE;
}
