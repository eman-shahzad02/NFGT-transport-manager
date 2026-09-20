/**
 * Shared currency formatting for the whole app.
 *
 * EVERY money value must go through this helper so the app never mixes "Rs."
 * with "PKR". One place, one prefix.
 */

/** Currency code shown before every amount. */
export const CURRENCY_CODE = 'PKR';

/**
 * Formats a numeric amount as e.g. `PKR 245,000`.
 * Non-finite / empty input renders as `PKR 0` rather than `NaN`.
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
    ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : amount.toLocaleString('en-US');

  return `${CURRENCY_CODE} ${formatted}`;
};

export default formatCurrency;
