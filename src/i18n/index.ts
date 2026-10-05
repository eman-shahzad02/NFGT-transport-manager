/**
 * NFGT — i18n barrel.
 *
 * Owns the catalogue registry and the translation lookup. Kept free of React
 * so it can be imported from anywhere (contexts, utils, tests) without
 * dragging in hooks.
 *
 * SAFETY CONTRACT
 * ---------------
 * `t()` resolves in three ordered steps:
 *    1. requested locale catalogue
 *    2. English catalogue (always complete)
 *    3. the key itself
 *
 * Because English is total and step 3 is the key string, `t()` can never
 * return `undefined`, never throw and never render blank — which is what
 * makes the not-yet-translated locales (bn/tl/tr/ru) safe to expose today.
 * An unknown/corrupt locale code is coerced to English by `resolveLanguage`
 * rather than indexing a missing object.
 */
import { en } from './translations/en';
import { ar } from './translations/ar';
import { ur } from './translations/ur';
import { hi } from './translations/hi';
import { bn } from './translations/bn';
import { tl } from './translations/tl';
import { tr } from './translations/tr';
import { ru } from './translations/ru';
import { DEFAULT_LANGUAGE, resolveLanguage, type Language } from './languages';

/**
 * Every catalogue keyed by language code.
 *
 * Adding a language = add the import, add the entry here, add the entry in
 * `SUPPORTED_LANGUAGES`. Nothing else in the app needs to change.
 */
export const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en,
  ar,
  ur,
  hi,
  bn,
  tl,
  tr,
  ru,
};

/**
 * The full set of translatable keys, derived from the English catalogue so
 * the compiler rejects typos at `t()` call sites instead of silently
 * rendering the raw key at runtime.
 */
export type TranslationKey = keyof typeof en;

/**
 * Translate `key` into `language`.
 *
 * @param language Requested locale. Unrecognised values fall back to English.
 * @param key      Catalogue key. Falls back to the key text if unknown.
 */
export const translate = (
  language: string,
  key: TranslationKey
): string => {
  const safeLanguage = resolveLanguage(language);
  const catalogue = TRANSLATIONS[safeLanguage];
  const english = TRANSLATIONS[DEFAULT_LANGUAGE];
  // Step 1 -> requested locale, step 2 -> English, step 3 -> key itself.
  return catalogue[key] ?? english[key] ?? key;
};

/**
 * How many of the English keys a locale actually translates. Used by the
 * Language screen to show an honest completeness figure instead of a
 * hardcoded "100%".
 */
export const translationCoverage = (language: string): number => {
  const catalogue = TRANSLATIONS[resolveLanguage(language)];
  const total = Object.keys(TRANSLATIONS[DEFAULT_LANGUAGE]).length;
  if (total === 0) return 0;
  const translated = Object.keys(catalogue).filter(
    (key) => catalogue[key] !== undefined
  ).length;
  return Math.round((translated / total) * 100);
};

export * from './languages';