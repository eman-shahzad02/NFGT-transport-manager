import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Image,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import {
  COMPANY_LOGO,
  COMPANY_LOGO_MARK,
  COMPANY_SHORT_NAME,
  COMPANY_TAGLINE_DISPLAY,
} from '../../constants/branding';

/* ------------------------------------------------------------------ */
/* ONE brand logo component for the whole app                          */
/* ------------------------------------------------------------------ */

/**
 * Size variants. The full emblem is read from `assets/branding/logo-full.png`
 * (a square image containing the clock tower + wings + wordmark), so it is
 * ALWAYS rendered with `resizeMode="contain"` and NEVER cropped, stretched or
 * placed inside a circular mask.
 *
 * - `header` → 44px emblem + "NFGT" wordmark and tagline (used by AppHeader)
 * - `login`  → 132px emblem (login / role selection)
 * - `splash` → 60% of the screen width, capped at 280px
 * - `mark`   → 34px circular tower badge, ONLY for sizes below 32px
 *
 * Legacy aliases `sm` / `md` / `lg` are accepted so older call sites keep
 * working: sm → header, md → login, lg → login.
 */
export type BrandLogoSize =
  | 'header'
  | 'login'
  | 'splash'
  | 'mark'
  | 'sm'
  | 'md'
  | 'lg';

type CanonicalSize = 'header' | 'login' | 'splash' | 'mark';

const CANONICAL: Record<BrandLogoSize, CanonicalSize> = {
  header: 'header',
  login: 'login',
  splash: 'splash',
  mark: 'mark',
  sm: 'header',
  md: 'login',
  lg: 'login',
};

/** Square emblem box per canonical variant (mark = compact tower badge). */
const EMBLEM_BOX: Record<'header' | 'login' | 'mark', number> = {
  header: 44,
  login: 132,
  mark: 34,
};

/** Type scale for the wordmark block. */
const WORDMARK_SCALE: Record<
  CanonicalSize,
  { title: number; subtitle: number; gap: number }
> = {
  header: { title: 16, subtitle: 9.5, gap: 9 },
  login: { title: 24, subtitle: 12, gap: 12 },
  splash: { title: 28, subtitle: 13, gap: 14 },
  mark: { title: 16, subtitle: 9.5, gap: 8 },
};

interface BrandLogoProps {
  /** Size variant. Defaults to `header`. */
  size?: BrandLogoSize;
  /** Show the "NFGT" wordmark + tagline next to the emblem. */
  showWordmark?: boolean;
  /** 'row' beside the emblem, 'stack' centred underneath (splash / login). */
  orientation?: 'row' | 'stack';
  /**
   * Forces the compact source. `auto` uses the full emblem unless the box is
   * smaller than 32px, in which case the circular tower badge is used.
   */
  variant?: 'auto' | 'full' | 'mark';
  style?: StyleProp<ViewStyle>;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'header',
  showWordmark = true,
  orientation = 'row',
  variant = 'auto',
  style,
}) => {
  const { colors } = useTheme();
  const canonical = CANONICAL[size];
  const scale = WORDMARK_SCALE[canonical];

  // Splash artwork is relative to the viewport: ~60% of the width, max 280px.
  const box =
    canonical === 'splash'
      ? Math.min(Math.round(Dimensions.get('window').width * 0.6), 280)
      : EMBLEM_BOX[canonical];

  const useMark = variant === 'mark' || (variant === 'auto' && box < 32);
  const source = useMark ? COMPANY_LOGO_MARK : COMPANY_LOGO;

  return (
    <View
      style={[
        orientation === 'stack' ? styles.stack : styles.row,
        { gap: scale.gap },
        style,
      ]}
    >
      {/* resizeMode="contain" — the official emblem is never cropped or stretched. */}
      <Image
        source={source}
        style={{ width: box, height: box }}
        resizeMode="contain"
        accessibilityLabel={COMPANY_SHORT_NAME}
      />
      {showWordmark && (
        <View style={orientation === 'stack' ? styles.wordmarkStack : undefined}>
          <Text
            style={[
              styles.title,
              { fontSize: scale.title, color: colors.text },
              orientation === 'stack' && styles.centerText,
            ]}
          >
            {COMPANY_SHORT_NAME}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { fontSize: scale.subtitle, color: colors.textSecondary },
              orientation === 'stack' && styles.centerText,
            ]}
            numberOfLines={1}
          >
            {COMPANY_TAGLINE_DISPLAY}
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
  stack: {
    alignItems: 'center',
  },
  wordmarkStack: {
    alignItems: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subtitle: {
    fontWeight: '600',
    letterSpacing: 0.2,
    marginTop: 1,
  },
});

/**
 * Backwards-compatible default export. Existing screens still import this
 * component as `Logo`; new code imports `BrandLogo`. Same implementation —
 * there is only ONE logo component in the app.
 */
export default BrandLogo;
