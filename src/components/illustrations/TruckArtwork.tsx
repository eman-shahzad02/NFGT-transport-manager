import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * Flat side-view truck artwork for the transporter type-selection cards.
 *
 * IMPORTANT: this project does NOT depend on `react-native-svg`, so the truck
 * is drawn with plain themed Views — rects, rounded rects, thin rib bars,
 * circle wheels, and the zero-size border-triangle trick for the two slanted
 * edges (cab nose + window front). Every colour is a theme token; only the cab
 * colour is a prop so the same drawing serves both role cards.
 *
 * Geometry follows the approved reference (viewBox 0 0 130 62), painted back
 * to front: ground shadow → trailer → ribs → colour band → exhaust → cab →
 * window → headlight → chassis → wheels.
 *
 * Exports:
 *   - TruckArtwork      — one truck (`cabColor` prop, 130:62 aspect).
 *   - TruckFleetArtwork — staggered three-truck composition for the fleet card
 *     (146:88), drawn back to front: muted → secondary → primary cabs.
 *   If bitmap artwork is supplied later, only this file has to change (render
 *   <Image> sources instead of the View drawing).
 */

/** Reference drawing box of a single truck (viewBox units). */
const TRUCK_W = 130;
const TRUCK_H = 62;

/** Reference box of the three-truck composition (viewBox units). */
const FLEET_W = 146;
const FLEET_H = 88;

interface TruckArtworkProps {
  /** Cab + colour-band colour — pass a theme token (e.g. colors.primary). */
  cabColor: string;
  /** Rendered height in px; the width follows the 130:62 aspect. */
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const TruckArtwork: React.FC<TruckArtworkProps> = ({
  cabColor,
  height = 62,
  style,
}) => {
  const { colors } = useTheme();
  /** 1 viewBox unit in px. */
  const u = (v: number) => v * (height / TRUCK_H);

  return (
    <View style={[{ width: u(TRUCK_W), height: u(TRUCK_H) }, style]}>
      {/* Ground shadow (ellipse ≈ rounded bar). */}
      <View
        style={{
          position: 'absolute',
          left: u(5),
          top: u(56),
          width: u(120),
          height: u(6),
          borderRadius: u(3),
          backgroundColor: colors.text,
          opacity: 0.14,
        }}
      />
      {/* Trailer box. */}
      <View
        style={{
          position: 'absolute',
          left: u(4),
          top: u(6),
          width: u(84),
          height: u(36),
          borderRadius: u(3),
          borderWidth: u(1.5),
          backgroundColor: colors.truckTrailer,
          borderColor: colors.truckTrailerStroke,
        }}
      />
      {/* Trailer ribs. */}
      {[18, 32, 46, 60, 74].map(x => (
        <View
          key={x}
          style={{
            position: 'absolute',
            left: u(x - 0.75),
            top: u(10),
            width: u(1.5),
            height: u(28),
            backgroundColor: colors.truckRib,
          }}
        />
      ))}
      {/* Colour band. */}
      <View
        style={{
          position: 'absolute',
          left: u(4),
          top: u(30),
          width: u(84),
          height: u(6),
          backgroundColor: cabColor,
        }}
      />
      {/* Exhaust stack. */}
      <View
        style={{
          position: 'absolute',
          left: u(93),
          top: u(8),
          width: u(3),
          height: u(12),
          borderRadius: u(1),
          backgroundColor: colors.secondary,
        }}
      />
      {/* Cab: body + slanted nose (border triangle) + lower nose box. */}
      <View
        style={{
          position: 'absolute',
          left: u(92),
          top: u(18),
          width: u(20),
          height: u(24),
          borderTopLeftRadius: u(4),
          backgroundColor: cabColor,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: u(112),
          top: u(18),
          width: 0,
          height: 0,
          borderRightWidth: u(12),
          borderBottomWidth: u(14),
          borderRightColor: 'transparent',
          borderTopColor: 'transparent',
          borderLeftColor: 'transparent',
          borderBottomColor: cabColor,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: u(112),
          top: u(32),
          width: u(12),
          height: u(10),
          backgroundColor: cabColor,
        }}
      />
      {/* Window: body + slanted front edge (border triangle). */}
      <View
        style={{
          position: 'absolute',
          left: u(98),
          top: u(22),
          width: u(12),
          height: u(9),
          backgroundColor: colors.background,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: u(110),
          top: u(22),
          width: 0,
          height: 0,
          borderRightWidth: u(7),
          borderBottomWidth: u(9),
          borderRightColor: 'transparent',
          borderTopColor: 'transparent',
          borderLeftColor: 'transparent',
          borderBottomColor: colors.background,
        }}
      />
      {/* Headlight. */}
      <View
        style={{
          position: 'absolute',
          left: u(120),
          top: u(34),
          width: u(4),
          height: u(3),
          borderRadius: u(1),
          backgroundColor: colors.truckHeadlight,
        }}
      />
      {/* Chassis. */}
      <View
        style={{
          position: 'absolute',
          left: u(4),
          top: u(42),
          width: u(122),
          height: u(5),
          borderRadius: u(2),
          backgroundColor: colors.text,
        }}
      />
      {/* Wheels + hubs. */}
      {[22, 38, 106].map(cx => (
        <View
          key={cx}
          style={{
            position: 'absolute',
            left: u(cx - 7.5),
            top: u(43.5),
            width: u(15),
            height: u(15),
            borderRadius: u(7.5),
            backgroundColor: colors.text,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: u(6),
              height: u(6),
              borderRadius: u(3),
              backgroundColor: colors.border,
            }}
          />
        </View>
      ))}
    </View>
  );
};

interface TruckFleetArtworkProps {
  /** Rendered height in px; the width follows the 146:88 aspect. */
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** Back-to-front truck placements (translate + scale, viewBox units). */
const TRIO: { left: number; top: number; scale: number }[] = [
  { left: 4, top: 2, scale: 0.62 }, // back truck
  { left: 26, top: 20, scale: 0.66 }, // middle truck
  { left: 50, top: 40, scale: 0.7 }, // front truck
];

export const TruckFleetArtwork: React.FC<TruckFleetArtworkProps> = ({
  height = 88,
  style,
}) => {
  const { colors } = useTheme();
  /** 1 viewBox unit in px. */
  const u = (v: number) => v * (height / FLEET_H);
  const cabColors = [colors.truckCabMuted, colors.secondary, colors.primary];

  return (
    <View style={[{ width: u(FLEET_W), height: u(FLEET_H) }, style]}>
      {TRIO.map((t, index) => (
        <View key={index} style={{ position: 'absolute', left: u(t.left), top: u(t.top) }}>
          <TruckArtwork
            cabColor={cabColors[index]}
            height={TRUCK_H * t.scale * (height / FLEET_H)}
          />
        </View>
      ))}
    </View>
  );
};

export default TruckArtwork;

