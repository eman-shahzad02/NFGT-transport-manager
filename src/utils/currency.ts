/**
 * Shared currency formatting for the whole app.
 *
 * EVERY money value must go through this helper so the app never mixes
 * prefixes or locales. The currency code and locale come from the single
 * locale config (constants/locale.ts) — AED / en-AE for NFGT.
 */
import { LOCALE } from '../constants/locale';

/** Currency code shown before every amount (from the locale config). */
export const CURRENCY_CODE = LOCALE.currencyCode;

/** Locale tag used for digit grouping (from the locale config). */
export const FORMAT_LOCALE = LOCALE.localeTag;

/**
 * Formats a numeric amount as e.g. `AED 1,250`.
 * Non-finite / empty input renders as `AED 0` rather than `NaN`.
 */
export const formatCurrency = (
  value: number | string | null | undefined,
  options?: { withDecimals?: boolean; compact?: boolean }
): string => {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^0-9.-]/g, ''));
  const amount = Number.isFinite(parsed) ? parsed : 0;

  if (options?.compact && Math.abs(amount) >= 1_000_000) {
    return `${CURRENCY_CODE} ${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (options?.compact && Math.abs(amount) >= 1_000) {
    return `${CURRENCY_CODE} ${(amount / 1_000).toFixed(1)}K`;
  }

  const formatted = options?.withDecimals
    ? amount.toLocaleString(FORMAT_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : amount.toLocaleString(FORMAT_LOCALE);

  return `${CURRENCY_CODE} ${formatted}`;
};

export default formatCurrency;
