import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Layout } from '../../theme/theme';
import { BrandLogo } from '../../components/brand/Logo';
import Icon from '../../components/Icon';
import {
  COMPANY_FULL_NAME_LINES,
  COMPANY_TAGLINE,
} from '../../constants/branding';

const { width: rawWidth, height } = Dimensions.get('window');
// Clamp to the centred app column on web (same pattern as QuickActionTile) so
// the progress bar never renders wider than `Layout.contentMaxWidth`.
const width = Math.min(rawWidth, Layout.contentMaxWidth);

/**
 * In-app splash screen shown while auth is restoring AND for a minimum of
 * ~2 seconds (enforced by AppNavigator). The native splash in app.json hands
 * off to this screen seamlessly: same warm beige background, same centred
 * logo-full.png.
 *
 * Layout (per reference design):
 *   - warm beige #F3EADF, subtle lighter gradient at top
 *   - large centred logo-full.png (~60% width, max 280px)
 *   - FULL company name in bold dark brown, two lines
 *   - tagline "LOGISTICS & CAR RECOVERY" in small taupe uppercase, letter-spaced
 *   - faint city/truck watermark at bottom (placeholder - asset missing)
 *   - thin brown animated progress bar near the bottom
 */
const SplashScreen: React.FC = () => {
  const { colors } = useTheme();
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

    // Loading bar animates to 100% over ~2 seconds.
    const interval = setInterval(() => {
      setLoadingProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 5;
      });
    }, 50);

    return () => clearInterval(interval);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Subtle lighter gradient at the top of the warm background */}
      <View style={[styles.topGradient, { backgroundColor: colors.chrome }]} />

      {/* Faint city + truck watermark at the bottom (placeholder - asset missing) */}
      <View style={styles.watermark}>
        <View style={styles.watermarkRow}>
          {[...Array(5)].map((_, i) => (
            <View
              key={i}
              style={[
                styles.watermarkBuilding,
                { opacity: 0.05, backgroundColor: colors.primaryDark },
              ]}
            />
          ))}
          <Icon name="vehicle" size={32} color={colors.primary} style={{ opacity: 0.04, marginHorizontal: 10 }} />
          <Icon name="vehicle" size={24} color={colors.primary} style={{ opacity: 0.03, marginHorizontal: 10 }} />
          <Icon name="vehicle" size={28} color={colors.primary} style={{ opacity: 0.04, marginHorizontal: 10 }} />
        </View>
      </View>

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
        {/* Large centred logo-full.png (~60% width, capped at 280px) */}
        <View style={styles.logoSection}>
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
          <View style={styles.progressBar}>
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
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.22,
    opacity: 0.5,
  },
  watermark: {
    position: 'absolute',
    bottom: height * 0.08,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  watermarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  watermarkBuilding: {
    width: 6,
    height: 14,
    borderRadius: 1,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 48,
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
    bottom: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  progressBar: {
    width: width * 0.52,
    height: 3,
    backgroundColor: 'rgba(139, 90, 43, 0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});

export default SplashScreen;
