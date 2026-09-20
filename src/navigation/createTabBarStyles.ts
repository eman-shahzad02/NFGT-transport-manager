import { Platform } from 'react-native';
import { Colors } from '../theme/theme';

interface TabBarColors {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  border: string;
  text: string;
  textSecondary: string;
  /** Ivory chrome token (tab bar / header). Falls back to `surface`. */
  chrome?: string;
}

interface TabBarInsets {
  bottom: number;
}

/**
 * Shared tab bar style factory for all four panel navigators.
 * Eliminates duplicated tab bar styling across Admin/Customer/Driver/Transporter.
 *
 * Reference design: ivory background, thin top border, 5 small labels, active
 * tab in golden-brown and inactive tabs in taupe. The bar lives INSIDE the
 * centred app column on web, so it always matches the header/content width.
 */
export const createTabBarStyles = (colors: TabBarColors, insets: TabBarInsets) => ({
  tabBarStyle: {
    backgroundColor: colors.chrome ?? colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: 62 + insets.bottom,
    // Keep a floor so labels never touch the screen edge on devices
    // without a gesture bar (mirrors the previous per-navigator logic).
    paddingBottom: Math.max(insets.bottom, 8),
    paddingTop: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#5B3E22',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  } as const,
  /** Active tab uses the golden-brown primary from the reference design. */
  tabBarActiveTintColor: colors.primary,
  /** Inactive tabs are taupe. */
  tabBarInactiveTintColor: colors.textSecondary,
  tabBarLabelStyle: {
    fontSize: 11,
    fontWeight: '600',
  } as const,
  headerShown: false,
});

/**
 * Pre-built light/dark mode tab bar config using the NFGT theme.
 */
export const createTabBarConfig = (isDark: boolean, insets: TabBarInsets) => {
  const palette = isDark ? Colors.dark : Colors.light;
  return createTabBarStyles(
    {
      primary: palette.primary,
      accent: palette.accent,
      background: palette.background,
      surface: palette.surface,
      border: palette.border,
      text: palette.text,
      textSecondary: palette.textSecondary,
    },
    insets
  );
};