/**
 * Single source of truth for the app's locale / regional configuration.
 *
 * NFGT is a UAE company (Abu Dhabi), so every currency amount, phone number,
 * date/locale tag, VAT rate and distance unit in the app must come from here.
 * Screens must never hardcode "AED", "+971", "UAE", ... — import LOCALE.
 */
export const LOCALE: {
  currencyCode: string;
  localeTag: string;
  vatPercent: number;
  phonePrefix: string;
  country: string;
  countryName: string;
  distanceUnit: string;
  defaultTimezone: string;
} = {
  /** ISO 4217 currency code shown before every amount. */
  currencyCode: 'AED',
  /** BCP 47 locale used for number/date formatting. */
  localeTag: 'en-AE',
  /** UAE VAT rate (percent). */
  vatPercent: 5,
  /** International dialling prefix for phone numbers. */
  phonePrefix: '+971',
  /** Short country code shown to users. */
  country: 'UAE',
  /** Full country name. */
  countryName: 'United Arab Emirates',
    /** Distance unit used across loads, orders and trips. */
  distanceUnit: 'km',
  /** IANA timezone used for all local timestamps (Abu Dhabi). */
  defaultTimezone: 'Asia/Dubai',
} as const;

export default LOCALE;
