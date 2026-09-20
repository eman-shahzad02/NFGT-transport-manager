import React, { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout, Shadows } from '../../theme/theme';

const IS_WEB = Platform.OS === 'web';

/**
 * AppShell — ONE global layout frame for the whole app.
 *
 * On WEB: the entire app (header, screen content AND the bottom tab bar) is
 * wrapped in a single centred column capped at `Layout.contentMaxWidth` (480),
 * sitting on a darker beige page backdrop. Without this, Expo Web stretched
 * the shell to the full browser width while individual screens were narrower,
 * so the header and tab bar did not line up with the content.
 *
 * On NATIVE: renders children untouched — phone layouts are unchanged.
 */
export const AppShell: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { colors } = useTheme();

  if (!IS_WEB) return <>{children}</>;

  return (
    <View style={[styles.page, { backgroundColor: colors.backdrop }]}>
      <View
        style={[
          styles.column,
          Shadows.medium,
          { backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.contentMaxWidth,
    alignSelf: 'center',
    overflow: 'hidden',
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
});

export default AppShell;
