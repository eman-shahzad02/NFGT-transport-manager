import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { I18nManager } from 'react-native';
import { dataRepository } from '../services/dataRepository';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  getLanguageDefinition,
  isRTLLanguage,
  resolveLanguage,
  translate,
  type Language,
  type TranslationKey,
  type TranslationVars,
} from '../i18n';

type Direction = 'ltr' | 'rtl';

interface LanguageContextType {
  language: Language;
  direction: Direction;
  /** True when the active language is written right-to-left (ar / ur). */
  isRTL: boolean;
  /** The full picker registry, so screens never hardcode a language list. */
  supportedLanguages: typeof SUPPORTED_LANGUAGES;
  setLanguage: (lang: Language) => Promise<void>;
  /**
   * Translate `key`, optionally substituting `{{name}}` placeholders with
   * `vars`. The second argument is optional so every existing `t(key)` call
   * is untouched.
   */
  t: (key: TranslationKey, vars?: TranslationVars) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

/**
 * React Native mirrors `flexDirection: 'row'`, `row-reverse` and
 * `start`/`end` padding automatically ONLY once the native layout direction
 * is switched. This is the single place that does it.
 *
 * Note: on native, `forceRTL` requires an app restart to fully take effect
 * (the root view's direction is baked at mount). We still call it eagerly so
 * the layout flips as soon as the process restarts, and we expose `direction`
 * from context so components can adapt immediately without waiting.
 */
const applyLayoutDirection = (language: Language) => {
  const shouldBeRTL = isRTLLanguage(language);
  try {
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== shouldBeRTL) {
      I18nManager.forceRTL(shouldBeRTL);
    }
  } catch (error) {
    // Never let a layout-direction failure break the app.
    console.warn('Error applying layout direction:', error);
  }
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLanguagePreference();
  }, []);

  const loadLanguagePreference = async () => {
    try {
      const settings = await dataRepository.getSettings();
      // Storage can hold anything (old builds, hand-edited data, a future
      // server response). `resolveLanguage` coerces unknown codes to English
      // so a corrupt value can never produce `undefined[key]` downstream.
      const resolved = resolveLanguage(settings?.language);
      setLanguageState(resolved);
      applyLayoutDirection(resolved);
    } catch (error) {
      console.error('Error loading language preference:', error);
      applyLayoutDirection(DEFAULT_LANGUAGE);
    } finally {
      setIsLoading(false);
    }
  };

  const setLanguage = async (lang: Language) => {
    // Guard the setter too — a bad code must never reach storage.
    const next = resolveLanguage(lang);
    try {
      setLanguageState(next);
      applyLayoutDirection(next);
      const settings = await dataRepository.getSettings();
      await dataRepository.saveSettings({ ...settings, language: next });
    } catch (error) {
      console.error('Error saving language preference:', error);
    }
  };

  const t = useCallback(
    (key: TranslationKey, vars?: TranslationVars) => translate(language, key, vars),
    [language]
  );

  if (isLoading) {
    return null;
  }

  const definition = getLanguageDefinition(language);

  return (
    <LanguageContext.Provider
      value={{
        language,
        direction: definition?.direction ?? 'ltr',
        isRTL: isRTLLanguage(language),
        supportedLanguages: SUPPORTED_LANGUAGES,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export type { Language, TranslationKey };