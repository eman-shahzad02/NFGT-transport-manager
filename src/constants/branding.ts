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
/**
 * Exact legal name as it must appear in the splash screen and the app data.
 * Keep the "- LLC" suffix exactly.
 */
export const COMPANY_FULL_NAME =
  'New Faisalabad General Transport & Car Recovery - LLC';
/**
 * Same name split for the splash screen so it renders as two centred lines
 * without ever hardcoding the strings inside a screen.
 */
export const COMPANY_FULL_NAME_LINES = [
  'New Faisalabad General Transport',
  '& Car Recovery - LLC',
] as const;
/** Lowercase tagline; the splash upper-cases it with letter spacing. */
export const COMPANY_TAGLINE = 'LOGISTICS & CAR RECOVERY';
/** Human-readable tagline shown beside the header wordmark. */
export const COMPANY_TAGLINE_DISPLAY = 'Logistics & Car Recovery';
export const COMPANY_SLOGAN = 'Reliable Transport for Your Business';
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
 * Wide city-skyline silhouette (clock tower + low buildings + a truck), used as
 * the faint watermark along the bottom of the splash screen. Transparent PNG,
 * 1360x440 (aspect 3.091), already rendered in a very pale mauve - so it only
 * needs a modest opacity multiplier, unlike the old hand-drawn placeholder.
 */
export const COMPANY_SKYLINE: ImageSourcePropType = require('../../assets/branding/splash-skyline.png');

/**
 * Optional hero artwork for the Customer / Driver home banners.
 * NOTE: `assets/branding/hero-truck.jpg` is NOT present in the repository yet.
 * `HERO_ARTWORK` stays undefined until the file is added; `HeroBanner` then
 * renders a warm brown gradient placeholder instead of a broken image. Once
 * you drop the file in, uncomment the require below and the banner picks it up
 * with no other change.
 */
export const HERO_ARTWORK: ImageSourcePropType | undefined = undefined;
// export const HERO_ARTWORK: ImageSourcePropType =
//   require('../../assets/branding/hero-truck.jpg');

/** True when the hero photograph is available (used for the honest UI label). */
export const HAS_HERO_ARTWORK = HERO_ARTWORK !== undefined;

/**
 * Mirror of the paths declared in `app.json` so the asset locations live in
 * exactly one documented place. `app.json` cannot read TypeScript, so keep
 * these strings in sync with the files in `assets/branding/`.
 */
export const BRAND_ASSETS = {
  appIcon: './assets/branding/icon.png',
  adaptiveIcon: './assets/branding/adaptive-icon.png',
  splashIcon: './assets/branding/splash-icon.png',
  heroTruck: './assets/branding/hero-truck.jpg',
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