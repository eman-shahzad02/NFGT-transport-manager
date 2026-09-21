import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';

/**
 * Truck artwork for the transporter type-selection cards.
 *
 * Client-supplied isometric NFGT illustrations (assets/branding/), rendered
 * with resizeMode="contain" so they are never stretched or cropped. This
 * project does NOT depend on `react-native-svg`, so the approved artwork
 * ships as PNG images (truck-single.png / truck-fleet.png) instead of a
 * vector drawing.
 *
 * Exports:
 *   - TruckArtwork      — one owner-operator truck (900:863 aspect).
 *   - TruckFleetArtwork — staggered three-truck fleet (1000:714 aspect).
 */

/** Client bitmap artwork. */
const SINGLE_TRUCK = require('../../../assets/branding/truck-single.png');
const FLEET_TRUCKS = require('../../../assets/branding/truck-fleet.png');

/** Native pixel sizes — used to keep the aspect ratio when sizing by height. */
const SINGLE_SIZE = { width: 900, height: 863 };
const FLEET_SIZE = { width: 1000, height: 714 };

interface TruckArtworkProps {
  /** Rendered height in px; the width follows the image aspect. */
  height?: number;
  style?: StyleProp<ImageStyle>;
}

export const TruckArtwork: React.FC<TruckArtworkProps> = ({ height = 70, style }) => (
  <Image
    source={SINGLE_TRUCK}
    resizeMode="contain"
    style={[{ width: height * (SINGLE_SIZE.width / SINGLE_SIZE.height), height }, style]}
    accessibilityLabel="Single NFGT truck"
  />
);

export const TruckFleetArtwork: React.FC<TruckArtworkProps> = ({ height = 70, style }) => (
  <Image
    source={FLEET_TRUCKS}
    resizeMode="contain"
    style={[{ width: height * (FLEET_SIZE.width / FLEET_SIZE.height), height }, style]}
    accessibilityLabel="Fleet of three NFGT trucks"
  />
);

export default TruckArtwork;
