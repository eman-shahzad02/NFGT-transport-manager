import { StyleSheet, Dimensions as RNDimensions } from 'react-native';

const { width, height } = RNDimensions.get('window');

// Color Palette - NFGT brand system derived from official logo
// Primary: reddish-brown (clock tower) | Secondary: dark brown/grey (text/elements)
// Accent: complementary golden-orange for CTAs | Neutral backgrounds for premium feel
export const Colors = {
  light: {
    // NFGT light palette - derived from the official logo artwork
    // (taupe wings + golden-brown tower stonework on warm cream stock).
    primary: '#8B5A2B', // Golden-brown from the clock tower - buttons & active tabs
    primaryDark: '#6B4420', // Pressed / darker shade of the primary
    primaryLight: '#A9743C', // Lighter golden-brown for highlights
    secondary: '#71655A', // Taupe from the logo wings
    accent: '#A9743C', // Warm gold accent for chips, badges and secondary CTAs
    // Warm neutral surfaces
    background: '#F3EADF', // Cream page background
    surface: '#FBF7F1', // Soft cream cards
    surfaceLight: '#FFFFFF', // White inputs and selected states
    text: '#33291F', // Deep warm brown for primary text
    textSecondary: '#71655A', // Taupe for secondary text
    textMuted: '#9A8B7C', // Lighter taupe for muted text
    border: '#E6D9C8', // Warm sand borders
    // Role-specific colors for premium cards (light theme)
    roleAdmin: '#7A5C3E', // Warm brown for Admin
    roleCustomer: '#5F7A5A', // Muted olive for Customer
    roleDriver: '#546E7A', // Muted blue-grey for Driver
    roleTransporter: '#A9743C', // Warm gold for Transporter
    // Semantic colors
    error: '#B23A2E',
    warning: '#96661A',
    success: '#4A7C59',
    info: '#4A6E8A',
  },
  dark: {
    // NFGT brand colors for dark mode
    primary: '#CD853F', // Lighter reddish-brown for dark mode
    primaryDark: '#8B4513', // Primary color
    primaryLight: '#DEB887', // Light tan for highlights
    secondary: '#8B7355', // Medium brown for dark mode
    accent: '#F6AD55', // Brighter orange for dark mode CTAs
    // Dark surfaces
    background: '#0F0D0A', // Very dark brown-grey
    surface: '#1A1815', // Dark brown-grey cards
    surfaceLight: '#2C2A26', // Lighter surface for selected states
    text: '#E8E4DF', // Light cream for primary text
    textSecondary: '#B5ADA3', // Medium grey-brown for secondary text
    textMuted: '#7A7066', // Darker brown for muted text
    border: '#3D3A36', // Subtle borders
    // Role-specific colors for premium cards (dark mode)
    roleAdmin: '#A0856D', // Lighter brown for Admin
    roleCustomer: '#8FA88F', // Lighter green for Customer
    roleDriver: '#7A9AA8', // Lighter blue for Driver
    roleTransporter: '#D4A84A', // Lighter golden for Transporter
    // Semantic colors for dark mode
    error: '#FC8181',
    warning: '#F6E05E',
    success: '#68D391',
    info: '#63B3ED',
  },
};

/**
 * Central status color mapping used by StatusBadge and any other
 * status-aware UI. Colours use the NFGT warm palette (golden-brown
 * primary, olive success, sand warning, taupe neutral) with soft
 * translucent fills for readability on both light and dark surfaces.
 *
 * The dark branches are retained unchanged for when dark mode is
 * re-enabled; only the light values were retuned for the reference design.
 */
export const getStatusColors = (
  status: string,
  isDark: boolean
): { backgroundColor: string; color: string } => {
  const danger = { backgroundColor: isDark ? 'rgba(197,48,48,0.18)' : 'rgba(178,58,46,0.10)', color: isDark ? '#FC8181' : '#B23A2E' };
  const success = { backgroundColor: isDark ? 'rgba(47,133,90,0.18)' : 'rgba(74,124,89,0.12)', color: isDark ? '#68D391' : '#4A7C59' };
  const infoBlue = { backgroundColor: isDark ? 'rgba(49,130,206,0.18)' : 'rgba(74,110,138,0.10)', color: isDark ? '#63B3ED' : '#4A6E8A' };
  const neutral = { backgroundColor: isDark ? 'rgba(122,112,102,0.22)' : 'rgba(113,101,90,0.10)', color: isDark ? '#B5ADA3' : '#71655A' };
  const amber = { backgroundColor: isDark ? 'rgba(214,158,46,0.18)' : 'rgba(150,102,26,0.12)', color: isDark ? '#F6E05E' : '#96661A' };
  const brandHighlight = { backgroundColor: isDark ? 'rgba(212,140,54,0.18)' : 'rgba(139,90,43,0.10)', color: isDark ? '#F6AD55' : '#8B5A2B' };

  switch (status.toLowerCase()) {
    case 'maintenance':
    case 'cancelled':
    case 'canceled':
    case 'failed':
    case 'rejected':
      return danger;
    case 'active':
    case 'available':
    case 'completed':
    case 'paid':
    case 'approved':
    case 'delivered':
      return success;
    case 'in-transit':
    case 'submitted':
    case 'confirmed':
    case 'assigned':
      return brandHighlight; // Use NFGT golden-brown for active transport states
    case 'inactive':
      return neutral;
    default:
      // pending and any unknown status
      return amber;
  }
};

// Spacing Scale
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

// Typography
export const Typography = {
  // Font sizes
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    xxl: 32,
    xxxl: 40,
  },
  // Font weights
  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  // Line heights
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
};

// Border Radius
export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

// Shadows
export const Shadows = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
};

// Screen Dimensions
export const ScreenDimensions = {
  width,
  height,
  isSmallDevice: width < 375,
  isMediumDevice: width >= 375 && width < 768,
  isLargeDevice: width >= 768,
};

// Animation durations
export const AnimationDuration = {
  fast: 200,
  normal: 300,
  slow: 500,
};

// Z-index layers
export const ZIndex = {
  base: 0,
  dropdown: 1000,
  sticky: 1020,
  fixed: 1030,
  modalBackdrop: 1040,
  modal: 1050,
  popover: 1060,
  tooltip: 1070,
};

// Extended typography aliases for consistent hierarchy
export const TypeScale = {
  caption: { fontSize: 12, lineHeight: 16, fontWeight: Typography.fontWeight.medium },
  body: { fontSize: 14, lineHeight: 20, fontWeight: Typography.fontWeight.normal },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: Typography.fontWeight.medium },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: Typography.fontWeight.normal },
  subtitle: { fontSize: 16, lineHeight: 24, fontWeight: Typography.fontWeight.semibold },
  title: { fontSize: 18, lineHeight: 24, fontWeight: Typography.fontWeight.semibold },
  headline: { fontSize: 22, lineHeight: 28, fontWeight: Typography.fontWeight.bold },
  display: { fontSize: 28, lineHeight: 36, fontWeight: Typography.fontWeight.bold },
};

// Soft fill backgrounds for semantic colors (chips, banners, compliance)
export const getSoftFill = (color: string, isDark: boolean): string => {
  const hex = color.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const alpha = isDark ? 0.18 : 0.10;
  return `rgba(${r},${g},${b},${alpha})`;
};

export const getOverlay = (isDark: boolean): string =>
  isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.4)';

// Pressed state opacity
export const PressedOpacity = 0.7;

// Minimum touch target
export const MinTouchTarget = 44;

export default {
  Colors,
  Spacing,
  Typography,
  BorderRadius,
  Shadows,
  ScreenDimensions,
  AnimationDuration,
  ZIndex,
};