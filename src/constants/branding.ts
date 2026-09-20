/**
 * NFGT — company / brand identity.
 *
 * Visible branding is "NFGT" everywhere. "Transport Manager" may only be
 * used as a generic description of the application, never as the brand name.
 *
 * OFFICIAL LOGO ASSETS (assets/branding/) - supplied by the client.
 *
 *   logo-full.png      square, transparent  -> splash, login, role selection
 *   logo-mark.png      circular tower badge -> AppHeader / compact headers
 *   icon.png           1024x1024, beige bg  -> app icon
 *   adaptive-icon.png                       -> Android adaptive icon foreground
 *   splash-icon.png                         -> native splash image
 *
 * These files are final artwork: never redraw, recolour or stretch them.
 * Always render with resizeMode="contain" so the aspect ratio is preserved.
 */
import type { ImageSourcePropType } from 'react-native';

export const COMPANY_SHORT_NAME = 'NFGT';
export const COMPANY_FULL_NAME =
  'New Faisalabad General Transport and Car Recovery - LLC';
export const COMPANY_TAGLINE = 'LOGISTICS & CAR RECOVERY';
export const COMPANY_SLOGAN = 'Moving Your Business Forward';
// Generic description only.
export const APP_DESCRIPTION = 'Professional Logistics Management';

// The required app icon/splash mark (vehicle icon with NFGT brand colors).
export const BRAND_MARK_GLYPH = 'vehicle';

/* ------------------------------------------------------------------------- */
/* Official logo artwork                                                      */
/* ------------------------------------------------------------------------- */

/**
 * Full NFGT emblem (tower + wings + "New Faisalabad General Transport" /
 * "Car Recovery" wordmark). Use on splash, login and role selection.
 */
export const COMPANY_LOGO: ImageSourcePropType = require('../../assets/branding/logo-full.png');

/**
 * Compact circular NFGT badge built from the tower mark. Readable down to
 * roughly 32px, so it is the right choice for headers.
 */
export const COMPANY_LOGO_MARK: ImageSourcePropType = require('../../assets/branding/logo-mark.png');

/**
 * Mirror of the paths declared in `app.json` so the asset locations live in
 * exactly one documented place. `app.json` cannot read TypeScript, so keep
 * these strings in sync with the files in `assets/branding/`.
 */
export const BRAND_ASSETS = {
  appIcon: './assets/branding/icon.png',
  adaptiveIcon: './assets/branding/adaptive-icon.png',
  splashIcon: './assets/branding/splash-icon.png',
} as const;

/**
 * Brand colours sampled directly from the official logo artwork.
 * The full theme (`src/theme/theme.ts`) is derived from these values.
 */
export const BRAND_COLORS = {
  /** Golden-brown stonework of the clock tower - primary actions, active tabs. */
  gold: '#8B5A2B',
  /** Taupe of the logo wings - muted text and borders. */
  taupe: '#71655A',
  /** Warm cream stock used behind the app icon and splash. */
  cream: '#F3EADF',
} as const;