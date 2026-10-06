import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { letterSpacingFor } from '../../i18n';
import { useAppDimensions } from '../../theme/theme';
import { BrandLogo } from '../../components/brand/Logo';
import { COMPANY_SKYLINE } from '../../constants/branding';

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
  const { t, language } = useLanguage();
  /**
   * `useAppDimensions()` wraps `useWindowDimensions()`, so this re-reads on
   * every resize / rotation, and it clamps `width` to `Layout.contentMaxWidth`
   * on web (the AppShell column is 480px wide there) so the progress bar never
   * renders wider than the column.
   *
   * `height` is the live window height. It MUST come from this hook rather than
   * a module-load `Dimensions.get('window')`: the old code read that once, so
   * every height-derived value froze at the boot size. With a 682px window the
   * gradient measured 150px, and after a real browser resize to 390px it was
   * STILL 150px instead of 0.22 * 390 = 85.8px.
   *
   * Note `width` is clamped to `Layout.contentMaxWidth` on web (the AppShell
   * column is 480px wide there) but `height` is NOT clamped to that token - it
   * is a *width* token, and the column is `flex: 1` so its height tracks the
   * viewport.
   */
  const { width, height } = useAppDimensions();

  /**
   * Vertical rhythm. Previously `container` used `justifyContent: 'center'`, so
   * the logo block's screen position was a function of viewport height: the same
   * content was centred in 390px on a phone and in 682px on a desktop window,
   * and it drifted again on every resize. Anchoring to the top with a
   * height-derived pad makes the position predictable, and the two gaps scale
   * with the viewport so the block keeps its proportions instead of crowding on
   * short screens or floating on tall ones.
   *
   * The clamps matter: without them a 1400px-tall window would push the logo
   * past the skyline, and a 400px-tall one would crush the gaps to nothing.
   */
  const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

  // Top-anchor fraction, linearly ramped rather than switched at a threshold.
  //
  // A flat 0.19 starves the bottom of the screen on short viewports: at
  // 390x682 the content block ends at 70.9% of the height and the skyline
  // starts at 74%, leaving a 21.1px band for a 4px bar - the measured gap was
  // only 3.4px. Pulling the content up to 0.15 there frees 27.3px.
  //
  // The ramp reaches the full 0.19 by 850px, so anchoring on tall windows is
  // unchanged (950px tall still resolves to exactly 0.19 -> 180.5px). A plain
  // `height < 750 ? 0.15 : 0.19` would also fit, but it puts a visible jump in
  // the layout right at 750px; interpolating keeps it continuous.
  const TOP_FRAC_SHORT = 0.15;
  const TOP_FRAC_TALL = 0.19;
  const TOP_RAMP_LO = 700;
  const TOP_RAMP_HI = 850;
  const topFrac =
    TOP_FRAC_SHORT +
    (TOP_FRAC_TALL - TOP_FRAC_SHORT) *
      clamp((height - TOP_RAMP_LO) / (TOP_RAMP_HI - TOP_RAMP_LO), 0, 1);

  const contentTop = clamp(height * topFrac, 96, 220);
  const logoGap = clamp(height * 0.07, 32, 80);
  const companyGap = clamp(height * 0.018, 10, 24);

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
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: contentTop },
      ]}
    >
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
        <View style={[styles.logoSection, { marginBottom: logoGap }]}>
          <View
            pointerEvents="none"
            style={[styles.logoGlow, { backgroundColor: colors.surface }]}
          />
          <BrandLogo size="splash" showWordmark={false} variant="full" />
        </View>

        {/* Full company name - two lines, bold dark brown */}
        <View style={[styles.companySection, { marginBottom: companyGap }]}>
          {[t('company.fullNameLine1'), t('company.fullNameLine2')].map(
            (line, idx) => (
              <Text
                key={idx}
                style={[styles.companyName, { color: colors.primaryDark }]}
              >
                {line}
              </Text>
            )
          )}
        </View>

        {/* Tagline - small taupe uppercase, letter-spaced.
            Tracking is script-sensitive: at 2.5px over ~34 characters the
            Arabic/Urdu variants would gain roughly 85px of width and the
            joined strokes would be torn apart, so `letterSpacingFor` returns
            0 for those scripts and the Latin/Cyrillic value elsewhere. */}
        <Text
          style={[
            styles.tagline,
            {
              color: colors.textSecondary,
              letterSpacing: letterSpacingFor(language, 2.5),
            },
          ]}
        >
          {t('app.tagline')}
        </Text>
      </Animated.View>

      {/* Thin brown animated progress bar.
          Deliberately a SIBLING of the content block, not a child: as a child it
          was positioned against the content's own height, so its distance from
          the logo depended on how tall the content happened to be (measured
          10.1px at 390x682 but only 12.5px at 1512x950, and it moved again on
          every resize). Anchored to the container it is a fixed fraction of the
          viewport instead. `fadeAnim` is kept so it still fades in with the
          rest, but the intro `scale` is not applied - that pop belongs to the
          logo, and scaling the bar about the container centre would throw the
          very spacing this fixes back off. */}
      <Animated.View style={[styles.progressSection, { opacity: fadeAnim }]}>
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
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // 'flex-start' + an inline `paddingTop` (height-derived, see render)
    // anchors the content to a predictable band. It was 'center', which made
    // the logo's screen position a function of viewport height.
    justifyContent: 'flex-start',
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
    // marginBottom is height-derived and supplied inline (see render)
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
    // marginBottom is height-derived and supplied inline (see render)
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
    // letterSpacing is supplied inline as letterSpacingFor(language, 2.5) so
    // this StyleSheet, which is built once at module load, never has to know
    // the active language. The catalogue stores the tagline in sentence case
    // so Login / Role selection reuse the key verbatim; the splash is the
    // uppercase variant (matching COMPANY_TAGLINE's all-caps artwork).
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  progressSection: {
    position: 'absolute',
    // Viewport-anchored: this is a direct child of `container` (which is
    // `flex: 1`, i.e. full column height), so this percentage is a fraction of
    // the SCREEN, not of the content block.
    //
    // 28% from the bottom puts the bar's lower edge at 72% of the viewport.
    // A 12% offset was suggested but is not usable: it lands the bar's lower
    // edge at 88% of the viewport, well past the skyline's top edge at 74%,
    // so the bar would sit inside the watermark.
    //
    // The binding constraint is the top of the band, not the bottom. The
    // content block's height is driven by WIDTH (the logo is ~72% of the
    // content width) while the bar is placed by HEIGHT, so on a narrow-tall
    // phone the block reaches much further down. Measured content bottoms:
    // 70.9% at 390x682 but only 63.6% at 1512x950. At 32% the bar sat INSIDE
    // the content at 390x682 (overlapping the tagline by 23.8px) while sitting
    // 37.9px clear at 1512x950. 28% clears both.
    bottom: '28%',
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
    // 0.1 -> 0.28 -> 0.4. At 0.1 the track composited to rgb(232.6, 219.6, 205)
    // over the splash background, only 1.136:1 contrast (effectively invisible).
    backgroundColor: 'rgba(139, 90, 43, 0.4)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});

export default SplashScreen;
