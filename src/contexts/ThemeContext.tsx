import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../theme/theme';

const THEME_KEY = '@transport_manager_theme';

/**
 * Stage B ships the single light palette from the approved reference design.
 *
 * The dark palette is still defined in `src/theme/theme.ts` and every screen
 * reads `isDark` from here, so nothing was thrown away - dark mode is simply
 * disabled. Flip this flag to `true` to bring the dark theme (and its toggles
 * in Settings / Account screens) back.
 */
const DARK_MODE_ENABLED = false;

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
  colors: typeof Colors.light;
  themeMode: ThemeMode;
  /** False while dark mode is disabled - screens hide their theme toggles. */
  darkModeEnabled: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState(false); // Light palette is the NFGT look
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadThemePreference();
  }, []);

  const loadThemePreference = async () => {
    try {
      if (!DARK_MODE_ENABLED) {
        // Dark mode disabled: always start on the light palette. The stored
        // preference is deliberately left untouched so it can be restored.
        setIsDark(false);
        return;
      }
      const savedTheme = await AsyncStorage.getItem(THEME_KEY);
      if (savedTheme) {
        setIsDark(savedTheme === 'dark');
      }
    } catch (error) {
      console.error('Error loading theme preference:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTheme = async () => {
    if (!DARK_MODE_ENABLED) {
      // No-op while dark mode is disabled - the toggles are hidden in the UI.
      return;
    }
    try {
      const newTheme = !isDark;
      setIsDark(newTheme);
      await AsyncStorage.setItem(THEME_KEY, newTheme ? 'dark' : 'light');
    } catch (error) {
      console.error('Error saving theme preference:', error);
    }
  };

  if (isLoading) {
    return null; // Or return a loading component
  }

  const colors = isDark ? Colors.dark : Colors.light;

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        toggleTheme,
        colors,
        themeMode: isDark ? 'dark' : 'light',
        darkModeEnabled: DARK_MODE_ENABLED,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};