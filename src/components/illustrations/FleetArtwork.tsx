import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * NFGT fleet-type illustrations for transporter onboarding.
 *
 * Pure vector artwork composed from the project's icon system
 * (@expo/vector-icons) plus themed Views — no bitmap assets, no emoji and no
 * third-party artwork. Colors derive from the NFGT theme so the illustration
 * stays on-brand in light and dark mode.
 *
 * Variants:
 *   - 'single': one owner-operator truck with golden motion stripes.
 *   - 'fleet':  staggered second truck communicating multiple-vehicle fleet
 *               operations.
 */

export type FleetArtVariant = 'single' | 'fleet';

interface FleetArtworkProps {
  variant: FleetArtVariant;
  /** Square side of the illustration panel. */
  size?: number;
}

const FleetArtwork: React.FC<FleetArtworkProps> = ({ variant, size = 110 }) => {
  const { colors } = useTheme();
  const isSingle = variant === 'single';
  const truckSize = Math.round(size * 0.46);
  const backTruckSize = Math.round(size * 0.32);

  return (
    <View
      style={[
        styles.panel,
        { width: size, height: size, backgroundColor: `${colors.primary}0D` },
      ]}
    >
      {/* Decorative accents peeking from the rounded corners */}
      <View
        style={[
          styles.ring,
          {
            width: size * 0.5,
            height: size * 0.5,
            borderColor: `${colors.accent}2E`,
            top: -size * 0.18,
            right: -size * 0.12,
          },
        ]}
      />
      <View
        style={[
          styles.dot,
          {
            width: Math.max(size * 0.08, 7),
            height: Math.max(size * 0.08, 7),
            backgroundColor: `${colors.accent}40`,
            left: size * 0.12,
            bottom: size * 0.16,
          },
        ]}
      />

      {/* Truck stage */}
      <View style={styles.stage}>
        {!isSingle && (
          <MaterialCommunityIcons
            name="truck"
            size={backTruckSize}
            color={`${colors.primary}4D`}
            style={[styles.backTruck, { top: size * 0.1, right: size * 0.1 }]}
          />
        )}
        <MaterialCommunityIcons name="truck" size={truckSize} color={colors.primary} />
      </View>

      {/* Golden motion stripes */}
      <View style={[styles.stripes, { marginBottom: size * 0.12 }]}>
        <View style={[styles.stripe, { backgroundColor: colors.accent }]} />
        <View style={[styles.stripe, { backgroundColor: `${colors.accent}80` }]} />
        <View style={[styles.stripe, { backgroundColor: `${colors.accent}40` }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
  },
  dot: {
    position: 'absolute',
    borderRadius: 999,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backTruck: {
    position: 'absolute',
  },
  stripes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stripe: {
    width: 12,
    height: 3,
    borderRadius: 2,
  },
});

export default FleetArtwork;
