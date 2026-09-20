import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, Image } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import {
  COMPANY_LOGO,
  COMPANY_LOGO_MARK,
  COMPANY_SHORT_NAME,
  COMPANY_TAGLINE,
} from '../../constants/branding';

/**
 * 'mark' - compact circular NFGT badge, for headers (readable down to ~32px)
 * 'full' - complete NFGT emblem, for splash / login / role selection
 */
type LogoVariant = 'mark' | 'full';
type LogoSize = 'sm' | 'md' | 'lg';

interface LogoProps {
  showWordmark?: boolean;
  size?: LogoSize;
  style?: StyleProp<ViewStyle>;
  /** Which official logo asset to render. Defaults to the compact mark. */
  variant?: LogoVariant;
}

/** Both official assets are square, so every logo box is a square. */
const MARK_BOX: Record<LogoSize, number> = { sm: 34, md: 46, lg: 72 };
const FULL_BOX: Record<LogoSize, number> = { sm: 44, md: 72, lg: 150 };

const WORDMARK: Record<LogoSize, { title: number; subtitle: number; gap: number }> = {
  sm: { title: 15, subtitle: 9, gap: 8 },
  md: { title: 20, subtitle: 11, gap: 10 },
  lg: { title: 34, subtitle: 16, gap: 14 },
};

const Logo: React.FC<LogoProps> = ({
  showWordmark = true,
  size = 'md',
  variant = 'mark',
  style,
}) => {
  const { colors } = useTheme();
  const box = variant === 'full' ? FULL_BOX[size] : MARK_BOX[size];
  const w = WORDMARK[size];
  const source = variant === 'full' ? COMPANY_LOGO : COMPANY_LOGO_MARK;

  return (
    <View style={[styles.row, { gap: w.gap }, style]}>
      {/* resizeMode="contain" so the official emblem is never stretched. */}
      <Image source={source} style={{ width: box, height: box }} resizeMode="contain" />
      {showWordmark && (
        <View style={styles.wordmark}>
          <Text style={[styles.title, { fontSize: w.title, color: colors.text }]}>
            {COMPANY_SHORT_NAME}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { fontSize: w.subtitle, color: colors.textMuted },
            ]}
          >
            {COMPANY_TAGLINE}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {},
  title: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontWeight: '700',
    letterSpacing: 1.6,
    marginTop: 2,
  },
});

export default Logo;