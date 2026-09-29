import { StyleSheet, Dimensions as RNDimensions, Platform, useWindowDimensions } from 'react-native';

const rawWindow = RNDimensions.get('window');

// Color Palette - NFGT brand system derived from official logo
// Primary: reddish-brown (clock tower) | Secondary: dark brown/grey (text/elements)
// Accent: complementary golden-orange for CTAs | Neutral backgrounds for premium feel
export const Colors = {
  light: {
    // ------------------------------------------------------------------
    // NFGT light palette — EXACT tokens from the approved reference design.
    // Light, premium, warm. No bright orange anywhere.
    // ------------------------------------------------------------------
    /** Buttons, active tab, "Bid" button. */
    primary: '#8B5A2B',
    /** Admin KPI strip, dark banners, role icon tiles. Also the pressed state. */
    primaryDark: '#5B3E22',
    /** Lighter golden-brown for highlights. */
    primaryLight: '#A9743C',
    /** Taupe from the logo wings — borders / muted accents. */
    secondary: '#71655A',
    /** Warm gold accent for chips, badges and secondary CTAs. */
    accent: '#A9743C',
    // Warm neutral surfaces
    /** Page background. */
    background: '#F3EADF',
    /** Card / sheet background. */
    surface: '#FBF7F1',
    /** White inputs and selected states. */
    surfaceLight: '#FFFFFF',
    /** Primary text. */
    text: '#3A2A1A',
    /** Secondary / muted taupe text. */
    textSecondary: '#8C7B6A',
    /** Lightest taupe for captions and hints. */
    textMuted: '#A79A8A',
    /** Warm sand borders. */
    border: '#E6D9C8',
    /** Ivory tab bar / header background (reference: warm off-white). */
    chrome: '#FCF9F4',
    /** Beige page backdrop shown OUTSIDE the centred app column on web. */
    backdrop: '#EBDFCE',
    /** Soft gold/beige chip fill with brown text (In Progress, Spot Bid, Contract). */
    chipBackground: '#F1E3CD',
    chipBorder: '#E3D0B4',
    chipText: '#8B5A2B',
    /** Deep-brown rounded-square icon tile used on role cards and banners. */
    roleTile: '#5B3E22',
    /** Small icon-tile tints only (never used as a main colour). */
    tintSuccess: '#EAF1EA',
    tintInfo: '#E9EDF1',
    tintWarning: '#F7EADD',
    /** Selected transporter role-card fill (type-selection screen). */
    selectedCard: '#FFF6E8',
    // Role-specific accent colors (kept warm — deep brown tiles come from roleTile)
    roleAdmin: '#5B3E22',
    roleCustomer: '#7A6A52',
    roleDriver: '#6B7A6E',
    roleTransporter: '#8B5A2B',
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
    // ------------------------------------------------------------------
    // Structural counterparts of the light-only design tokens above.
    // Dark mode is disabled (see ThemeContext), but keeping the same key set
    // means `Colors.dark` stays structurally compatible with `Colors.light`,
    // so flipping the single enable flag still type-checks.
    // ------------------------------------------------------------------
    chrome: '#1A1815',
    backdrop: '#0A0908',
    chipBackground: '#3A2E22',
    chipBorder: '#4A3B2B',
    chipText: '#D4A84A',
    roleTile: '#2C2A26',
    tintSuccess: '#1E2A22',
    tintInfo: '#1C2229',
    tintWarning: '#2A2119',
    // Structural counterpart of the type-selection token.
    selectedCard: '#3A2E22',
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

/**
 * Layout tokens.
 *
 * `screenPadding` is the ONE horizontal padding every screen uses, so all
 * screens line up edge to edge. `contentMaxWidth` is the phone-width column
 * Expo Web centres the whole app inside (see `AppShell`), which also keeps
 * the header and the bottom tab bar on exactly the same width as the content.
 */
export const Layout = {
  /** Horizontal screen padding — use this on EVERY screen. */
  screenPadding: 16,
  /** Max width of the centred web/app column. */
  contentMaxWidth: 480,
  /** Vertical gap between major blocks on a screen. */
  sectionGap: 18,
  /** Reference-design shapes. */
  cardRadius: 16,
  /** Top corners of full-width bottom sheets (transporter type selection). */
  sheetRadius: 24,
  buttonRadius: 12,
  inputRadius: 12,
  chipRadius: 9999,
  iconTileRadius: 12,
} as const;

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
  /**
   * Reference-design soft card shadow. Barely visible — the cards read as
   * flat ivory panels sitting on the warm background.
   */
  soft: {
    shadowColor: '#5B3E22',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  small: {
    shadowColor: '#5B3E22',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  medium: {
    shadowColor: '#5B3E22',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  large: {
    shadowColor: '#5B3E22',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
};

// Screen Dimensions
// On WEB `RNDimensions.get('window').width` is the full browser viewport
// (e.g. 1512px), while `AppShell` renders the app inside a centred column
// capped at `Layout.contentMaxWidth` (480px). Clamp so this reports the width
// components actually lay out against. Native is untouched (phone widths are
// always <= 480).
const appWidth =
  Platform.OS === 'web'
    ? Math.min(rawWindow.width, Layout.contentMaxWidth)
    : rawWindow.width;

export const ScreenDimensions = {
  width: appWidth,
  height: rawWindow.height,
  isSmallDevice: appWidth < 375,
  isMediumDevice: appWidth >= 375 && appWidth < 768,
  isLargeDevice: appWidth >= 768,
};

/**
 * Reactive counterpart to `ScreenDimensions` for components that must respond
 * to rotation/resize. Like `ScreenDimensions`, `width` is clamped to the
 * centred app column on web.
 */
export const useAppDimensions = () => {
  const { width, height, scale, fontScale } = useWindowDimensions();
  const w = Platform.OS === 'web' ? Math.min(width, Layout.contentMaxWidth) : width;
  return {
    width: w,
    height,
    scale,
    fontScale,
    isSmallDevice: w < 375,
    isMediumDevice: w >= 375 && w < 768,
    isLargeDevice: w >= 768,
  };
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
// Reference design: titles 22-24 bold, section titles 16-18 semibold,
// body 13-14, captions 11-12 muted.
export const TypeScale = {
  /** Captions / tiny labels — 11-12px, muted. */
  caption: { fontSize: 12, lineHeight: 16, fontWeight: Typography.fontWeight.medium },
  /** Small label above a value (KPI strips, stat cards). */
  label: { fontSize: 12, lineHeight: 16, fontWeight: Typography.fontWeight.medium },
  /** Body copy — 13-14px. Never smaller. */
  body: { fontSize: 13.5, lineHeight: 19, fontWeight: Typography.fontWeight.normal },
  bodyMedium: { fontSize: 13.5, lineHeight: 19, fontWeight: Typography.fontWeight.medium },
  bodyLarge: { fontSize: 15, lineHeight: 22, fontWeight: Typography.fontWeight.normal },
  /** Section heading inside a screen — 16-18 semibold. */
  sectionTitle: { fontSize: 17, lineHeight: 23, fontWeight: Typography.fontWeight.semibold },
  subtitle: { fontSize: 16, lineHeight: 23, fontWeight: Typography.fontWeight.semibold },
  title: { fontSize: 18, lineHeight: 24, fontWeight: Typography.fontWeight.semibold },
  /** Screen title — 22-24 bold. */
  screenTitle: { fontSize: 24, lineHeight: 30, fontWeight: Typography.fontWeight.bold },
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
  Layout,
  Typography,
  BorderRadius,
  Shadows,
  ScreenDimensions,
  AnimationDuration,
  ZIndex,
};