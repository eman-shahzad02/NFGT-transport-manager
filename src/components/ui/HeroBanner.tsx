import React from 'react';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { HERO_ARTWORK } from '../../constants/branding';
import { Layout, Shadows } from '../../theme/theme';

interface HeroBannerProps {
  title: string;
  subtitle: string;
  /** Replaces the warm brown gradient placeholder when provided. */
  imageSource?: typeof HERO_ARTWORK;
  height?: number;
}

/**
 * Wide rounded hero banner used by the Customer and Driver home screens:
 * a dark-overlaid truck photograph with a bold white title and a smaller white
 * subtitle.
 *
 * ASSET STATUS — `assets/branding/hero-truck.jpg` is not in the repository yet,
 * so this renders a warm brown gradient placeholder built from stacked
 * translucent bands (no gradient package is installed). The moment you add the
 * image and set `HERO_ARTWORK` in `constants/branding.ts` the photo is used
 * automatically — nothing else changes.
 */
export const HeroBanner: React.FC<HeroBannerProps> = ({
  title,
  subtitle,
  imageSource,
  height = 148,
}) => {
  const { colors } = useTheme();
  const source = imageSource ?? HERO_ARTWORK;

  const overlay = (
    <>
      {/* Base warm brown wash. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primaryDark }]} />
      {/* Stacked bands fake a top-to-bottom gradient without a dependency. */}
      <View style={[styles.band, { top: 0, height: '30%', backgroundColor: colors.primary, opacity: 0.55 }]} />
      <View style={[styles.band, { top: '30%', height: '30%', backgroundColor: colors.primary, opacity: 0.32 }]} />
      <View style={[styles.band, { top: '60%', height: '40%', backgroundColor: colors.primaryDark, opacity: 0.5 }]} />
      {/* Fixed scrim so white text stays legible on the placeholder. */}
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
    </>
  );

  const text = (
    <View style={styles.texts}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </View>
  );

  return (
    <View
      style={[
        styles.wrap,
        Shadows.soft,
        { height, borderColor: colors.border, backgroundColor: colors.primaryDark },
      ]}
    >
      {source ? (
        <ImageBackground source={source} style={styles.fill} resizeMode="cover">
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
          {text}
        </ImageBackground>
      ) : (
        <View style={styles.fill}>
          {overlay}
          {text}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: Layout.screenPadding,
    borderRadius: Layout.cardRadius,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  /** Dark overlay so white type reads on any photo. */
  scrim: {
    backgroundColor: 'rgba(43,28,14,0.42)',
  },
  texts: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 24,
    gap: 3,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 12.5,
    fontWeight: '600',
  },
});

export default HeroBanner;
