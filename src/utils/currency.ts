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
 * The single numeric-cleanup rule for money, used by `formatCurrency` and by
 * every write path / migration that has to normalise a value into a number.
 *
 * Strips every character that cannot belong to a number (currency codes,
 * thousands separators, spaces) and coerces what is left. So `"AED 5,100"`,
 * `"5100"` and `" 5100 "` all become `5100`; `"abc"` becomes `NaN` and is
 * reported as 0 by `formatCurrency`, but callers that need to DETECT bad data
 * (e.g. the legacy-amount migration) should test `Number.isNaN` on the result.
 */
export const parseAmount = (value: number | string | null | undefined): number =>
  typeof value === 'number'
    ? value
    : Number(String(value ?? '').replace(/[^0-9.-]/g, ''));

/**
 * Formats a numeric amount as e.g. `AED 1,250`.
 * Non-finite / empty input renders as `AED 0` rather than `NaN`.
 */
export const formatCurrency = (
  value: number | string | null | undefined,
  options?: { withDecimals?: boolean; compact?: boolean }
): string => {
  const parsed = parseAmount(value);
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
