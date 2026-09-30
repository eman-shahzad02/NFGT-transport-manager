import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAppDimensions } from '../../theme/theme';
import { BrandLogo } from '../../components/brand/Logo';
import {
  COMPANY_FULL_NAME_LINES,
  COMPANY_SKYLINE,
  COMPANY_TAGLINE,
} from '../../constants/branding';

/**
 * Approximate a top-down fade from `colors.chrome` to the splash background.
 *
 * `expo-linear-gradient` is NOT a dependency, so a true gradient is not
 * available; these stacked bands approximate one. Each band is a flat fill at
 * a decreasing alpha, giving a stepped ramp instead of the single hard-edged
 * block the old one-band version produced.
 */
const GRADIENT_BANDS = [0.5, 0.34, 0.2, 0.09] as const;

/**
 * In-app splash screen shown while auth is restoring AND for a minimum of
 * ~2 seconds (enforced by AppNavigator). The native splash in app.json hands
 * off to this screen seamlessly: same warm beige background, same centred
 * logo-full.png.
 *
 * Layout (per reference design):
 *   - warm beige #F3EADF, subtle lighter gradient at top
 *   - large centred logo-full.png (~60% width, max 280px) on a soft glow disc
 *   - FULL company name in bold dark brown, two lines
 *   - tagline "LOGISTICS & CAR RECOVERY" in small taupe uppercase, letter-spaced
 *   - faint city-skyline watermark (splash-skyline.png) across the bottom
 *   - thin brown animated progress bar near the bottom
 */
const SplashScreen: React.FC = () => {
  const { colors } = useTheme();
  /**
   * `useAppDimensions()` wraps `useWindowDimensions()`, so this re-reads on
   * every resize / rotation, and it clamps `width` to `Layout.contentMaxWidth`
   * on web (the AppShell column is 480px wide there) so the progress bar never
   * renders wider than the column.
   *
   * `height` is deliberately NOT used for layout - see the `topGradient` /
   * `skyline` styles. The old code read `Dimensions.get('window').height` once
   * at module load, so every height-derived value froze at the boot size:
   * with a 682px window the gradient measured 150px, and after a real browser
   * resize to 390px it was STILL 150px instead of 0.22 * 390 = 85.8px.
   * Percentages resolve against the live column height, so they cannot go
   * stale. Clamping `height` to `Layout.contentMaxWidth` would be wrong too -
   * that is a *width* token, and the column is `flex: 1` so its height tracks
   * the viewport, not the 480px width.
   */
  const { width } = useAppDimensions();
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.8));
  const [loadingProgress, setLoadingProgress] = useState(0);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Loading bar animates to 100% over ~1.2s.
    //
    // Time-based rather than "prev + 5 every 50ms": the tick counter was
    // advancing far slower than intended (measured: only ~10% filled after
    // 1.4s), so the bar read as permanently empty. Deriving the percentage
    // from elapsed time makes the sweep correct whenever a tick lands.
    const start = Date.now();
    const DURATION_MS = 1200;
    const interval = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / DURATION_MS) * 100);
      setLoadingProgress(pct);
      if (pct >= 100) clearInterval(interval);
    }, 60);

    return () => clearInterval(interval);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Soft fade at the top of the warm background (stacked bands, see
          GRADIENT_BANDS) instead of one hard-edged block */}
      <View style={styles.gradientZone} pointerEvents="none">
        {GRADIENT_BANDS.map((bandOpacity, i) => (
          <View
            key={i}
            style={[
              styles.gradientBand,
              {
                height: `${100 / GRADIENT_BANDS.length}%`,
                top: `${(i * 100) / GRADIENT_BANDS.length}%`,
                backgroundColor: colors.chrome,
                opacity: bandOpacity,
              },
            ]}
          />
        ))}
      </View>

      {/* Faint city skyline watermark across the bottom (splash-skyline.png) */}
      <Image
        source={COMPANY_SKYLINE}
        style={[styles.skyline, { opacity: 0.55 }]}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel=""
      />

      {/* Main content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Large centred logo-full.png (~60% width, capped at 280px),
            lifted off the beige by a soft surface-coloured glow disc */}
        <View style={styles.logoSection}>
          <View
            pointerEvents="none"
            style={[styles.logoGlow, { backgroundColor: colors.surface }]}
          />
          <BrandLogo size="splash" showWordmark={false} variant="full" />
        </View>

        {/* Full company name - two lines, bold dark brown */}
        <View style={styles.companySection}>
          {COMPANY_FULL_NAME_LINES.map((line, idx) => (
            <Text
              key={idx}
              style={[styles.companyName, { color: colors.primaryDark }]}
            >
              {line}
            </Text>
          ))}
        </View>

        {/* Tagline - small taupe uppercase, letter-spaced */}
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          {COMPANY_TAGLINE}
        </Text>

        {/* Thin brown animated progress bar near the bottom */}
        <View style={styles.progressSection}>
          <View style={[styles.progressBar, { width: width * 0.52 }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: `${loadingProgress}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradientZone: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // Percentages (not `height * 0.22` px) so this tracks the real column
    // height on every resize / rotation. Measured: 682px window -> 150px
    // (22.0%), 390px window -> 85.8px (22.0%). A px value read once from the
    // boot-time `Dimensions.get('window')` stayed frozen at 150px in both.
    height: '22%',
  },
  gradientBand: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  skyline: {
    position: 'absolute',
    left: 0,
    right: 0,
    // 1360x440 artwork scaled to the full column width; 22% keeps the 3.09:1
    // artwork uncropped and sits just above the bottom edge.
    width: '100%',
    height: '22%',
    bottom: '4%',
  },
  logoSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 48,
  },
  logoGlow: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    opacity: 0.6,
  },
  companySection: {
    alignItems: 'center',
    marginBottom: 12,
  },
  companyName: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 23,
  },
  tagline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 2.5,
    textAlign: 'center',
  },
  progressSection: {
    position: 'absolute',
    // Sits ABOVE the skyline watermark, which starts at 22% from the bottom
    // plus its 4% offset. Measured 0px overlap / ~68px of clear space between
    // this bar and the artwork at a 682px window.
    bottom: '30%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 2,
  },
  content: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  progressBar: {
    // width is supplied inline from `useAppDimensions()` (see render)
    // 4px (was 3) so the bar has real presence at a glance.
    height: 4,
    // Was rgba(139, 90, 43, 0.1), which composited to rgb(232.6, 219.6, 205)
    // over the splash background - only 1.136:1 contrast, i.e. invisible.
    backgroundColor: 'rgba(139, 90, 43, 0.28)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});

export default SplashScreen;
