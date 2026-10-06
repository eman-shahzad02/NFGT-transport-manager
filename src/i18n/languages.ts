/**
 * NFGT — the single source of truth for supported app languages.
 *
 * EVERYTHING language-related derives from this file:
 *   - the `Language` union type            (derived, never hand-written)
 *   - `AppSettings.language` in types/data.ts
 *   - the Language picker screen
 *   - text direction (LTR / RTL)
 *
 * To ADD a language (e.g. Punjabi):
 *   1. add one entry to `SUPPORTED_LANGUAGES` below
 *   2. add `src/i18n/translations/<code>.ts`
 *   3. register it in `src/i18n/index.ts`
 * That is the whole change. No union edit, no picker edit, no context edit.
 *
 * `translationStatus` drives the "Coming soon" badge in the Language screen.
 * A language marked `partial`/`coming-soon` still WORKS: every missing key
 * falls back to English (see `t()` in src/i18n/index.ts). It is never blank
 * and never crashes.
 */

export type LanguageCode = string;

/** Which locales have a complete catalogue behind them in Phase 1. */
export type TranslationStatus = 'complete' | 'partial' | 'coming-soon';

export interface LanguageDefinition {
  /** ISO 639-1 code used in TRANSLATIONS, AppSettings and persisted storage. */
  code: LanguageCode;
  /** Name written in the language's OWN script — shown on the picker row. */
  nativeName: string;
  /** English name — shown as the secondary line on the picker row. */
  englishName: string;
  /** Text direction. Drives I18nManager.forceRTL and row/label alignment. */
  direction: 'ltr' | 'rtl';
  /**
   * Writing system of the language's OWN script. Drives script-sensitive
   * typography — chiefly whether decorative `letterSpacing` is safe to apply
   * (see `supportsLetterSpacing` below).
   */
  script: 'latin' | 'cyrillic' | 'arabic' | 'devanagari' | 'bengali';
  /** BCP-47 tag used for date/number formatting. */
  localeTag: string;
  /** Translation completeness, surfaced as a badge in the Language screen. */
  translationStatus: TranslationStatus;
  /**
   * Flag glyph rendered left of the language name on the picker row.
   * Uses text emoji (not font glyphs) so no asset/icon work is needed.
   */
  flag: string;
}

/**
 * Ordered as they appear in the picker: English first (the source language),
 * then the other fully-translated Phase 1 languages, then the
 * architecturally-supported ones still awaiting translation.
 */
export const SUPPORTED_LANGUAGES: readonly LanguageDefinition[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    direction: 'ltr',
    script: 'latin',
    localeTag: 'en-AE',
    translationStatus: 'complete',
    flag: '🇬🇧',
  },
  {
    code: 'ar',
    nativeName: 'عربي',
    englishName: 'Arabic',
    direction: 'rtl',
    script: 'arabic',
    localeTag: 'ar-AE',
    translationStatus: 'complete',
    flag: '🇦🇪',
  },
  {
    code: 'ur',
    nativeName: 'اردو',
    englishName: 'Urdu',
    direction: 'rtl',
    script: 'arabic',
    localeTag: 'ur-AE',
    translationStatus: 'complete',
    flag: '🇵🇰',
  },
  {
    code: 'hi',
    nativeName: 'हिंदी',
    englishName: 'Hindi',
    direction: 'ltr',
    script: 'devanagari',
    localeTag: 'hi-AE',
    translationStatus: 'complete',
    flag: '🇮🇳',
  },
  {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    direction: 'ltr',
    script: 'bengali',
    localeTag: 'bn-AE',
    translationStatus: 'coming-soon',
    flag: '🇧🇩',
  },
  {
    code: 'tl',
    nativeName: 'Tagalog',
    englishName: 'Tagalog (Filipino)',
    direction: 'ltr',
    script: 'latin',
    localeTag: 'fil-AE',
    translationStatus: 'coming-soon',
    flag: '🇵🇭',
  },
  {
    code: 'tr',
    nativeName: 'Türkçe',
    englishName: 'Turkish',
    direction: 'ltr',
    script: 'latin',
    localeTag: 'tr-AE',
    translationStatus: 'coming-soon',
    flag: '🇹🇷',
  },
  {
    code: 'ru',
    nativeName: 'Русский',
    englishName: 'Russian',
    direction: 'ltr',
    script: 'cyrillic',
    localeTag: 'ru-AE',
    translationStatus: 'coming-soon',
    flag: '🇷🇺',
  },
] as const;

/**
 * THE canonical language union. Derived from the registry so adding a
 * language above automatically widens `AppSettings.language` and every
 * `setLanguage(...)` call site.
 */
export type Language = (typeof SUPPORTED_LANGUAGES)[number]['code'];

/** Fallback used when storage holds an unknown/corrupt language code. */
export const DEFAULT_LANGUAGE: Language = 'en';

/** Every valid code, for cheap runtime validation. */
export const SUPPORTED_LANGUAGE_CODES: readonly Language[] =
  SUPPORTED_LANGUAGES.map((l) => l.code);

/**
 * Runtime guard for values coming from AsyncStorage, deep links or a future
 * server payload. Those are `unknown` at the boundary, so we must not trust
 * them — an unrecognised code resolves to English instead of producing
 * `undefined[key]` (which would throw) or a blank screen.
 */
export const isSupportedLanguage = (value: unknown): value is Language =>
  typeof value === 'string' &&
  (SUPPORTED_LANGUAGE_CODES as readonly string[]).includes(value);

/** Narrows any unknown/corrupt value to a supported code, defaulting to EN. */
export const resolveLanguage = (value: unknown): Language =>
  isSupportedLanguage(value) ? value : DEFAULT_LANGUAGE;

/** Registry lookup. Returns undefined for unknown codes. */
export const getLanguageDefinition = (
  code: string
): LanguageDefinition | undefined =>
  SUPPORTED_LANGUAGES.find((l) => l.code === code);

/** True when the language is written right-to-left. */
export const isRTLLanguage = (code: string): boolean =>
  getLanguageDefinition(code)?.direction === 'rtl';

/**
 * True when decorative `letterSpacing` renders correctly in this language.
 *
 * Connected scripts (Arabic/Urdu) and Brahmic scripts (Devanagari/Bengali)
 * are drawn as joined strokes with a headline; inserting space BETWEEN glyph
 * clusters tears those joins apart and, worse, adds real width to every
 * string. On the splash tagline that is 2.5px x ~34 chars ≈ 85px of extra
 * width inside a ~326px content column — enough to wrap an English one-liner.
 *
 * Latin and Cyrillic are unjoined and spacing-safe, so they keep the
 * reference design's tracking. Script style belongs HERE, not in the screens:
 * a screen asks one question and never hardcodes a language list.
 */
export const supportsLetterSpacing = (code: string): boolean => {
  const script = getLanguageDefinition(code)?.script;
  return script === 'latin' || script === 'cyrillic';
};

/**
 * Decorative tracking value for the current language: the designer's value
 * when the script supports it, 0 otherwise. Use inline so a `StyleSheet`
 * (built once at module load) never has to know the active language.
 *
 * @param code      Active language code.
 * @param value     Tracking in px the style would use for Latin text.
 */
export const letterSpacingFor = (code: string, value: number): number =>
  supportsLetterSpacing(code) ? value : 0;

/** BCP-47 tag for `Intl` date/number formatting, defaulting to en-AE. */
export const getLocaleTag = (code: string): string =>
  getLanguageDefinition(code)?.localeTag ?? 'en-AE';

/** Human label for the completeness badge shown on the picker row. */
export const TRANSLATION_STATUS_LABEL: Record<TranslationStatus, string> = {
  complete: 'Fully translated',
  partial: 'Partially translated',
  'coming-soon': 'Coming soon',
};