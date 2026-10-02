import { Order, StatusEvent, Trip } from '../types/data';
import { LOCALE } from '../constants/locale';

/**
 * Calculated Estimated Delivery Date (EDD).
 *
 * `Order.eta` / `Trip.eta` are free-text strings seeded by hand
 * ("Today, 6:30 PM") with no calculation behind them, and they are CLEARED on
 * completion (see services/orderTransition.ts and driverService.ts) — so
 * finished orders have no ETA at all. This module derives a real target date
 * from stored data instead. The legacy string fields are untouched and still
 * read/write; screens just prefer this derived value.
 *
 * Everything here is plain `Date` arithmetic. NFGT is UAE-only and Asia/Dubai
 * is a fixed UTC+4 with no DST, so no timezone library is required.
 */

/** Average line-haul speed. Mirrors the (dead) trackingService default. */
export const DEFAULT_AVG_SPEED_KMH = 60;
/** Loading at the origin — only added when the truck has not rolled yet. */
export const LOADING_BUFFER_MINUTES = 60;
/** Offload at the destination — always part of the promise to the customer. */
export const UNLOADING_BUFFER_MINUTES = 45;
/** Grace band so a job is not "Delayed" by a two-minute overrun. */
export const EDD_TOLERANCE_MINUTES = 30;

export type EDDStatus = 'On Time' | 'Delayed' | 'Early' | 'Scheduled';

export interface EDDResult {
  /** Real target Date, or null when there is not enough data to derive one. */
  target: Date | null;
  /** Formatted via LOCALE.localeTag, or a short reason when target is null. */
  display: string;
  status: EDDStatus;
  /** Anchor the calculation was built from (null when no anchor was found). */
  anchor: Date | null;
  /** Which step of the anchor fallback chain produced `anchor`. */
  anchorSource: EDDAnchorSource | null;
  /** Minutes late (positive) or early (negative) vs the tolerance band. */
  varianceMinutes: number | null;
}

export type EDDAnchorSource = 'trip.startedAt' | 'statusHistory' | 'orderDate';

/** Workflow statuses that mean the truck has physically rolled. */
const ROLLED_STATUSES = [
  'Loaded',
  'In Transit',
  'At Destination',
  'Unloading',
  'Delivered',
  'Completed',
];
/** Workflow statuses that mean the goods actually arrived. */
const DELIVERED_STATUSES = ['Delivered', 'Completed'];

/**
 * Parse the timestamp formats this app actually stores.
 *
 * `StatusEvent.at` is written in three different shapes depending on the
 * writer: `'2026-09-10 08:30'` (seed / recovery / quotation services), a full
 * ISO string with `Z` (orderTransition), and `'2026-09-10'` (Order.orderDate).
 * The space-separated forms carry NO timezone, so they are normalised to a
 * local-time ISO (date-time without offset is local per the ES spec) instead
 * of relying on engine-specific `new Date('YYYY-MM-DD HH:MM')` parsing.
 */
export function parseTimestamp(value?: string | null): Date | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Already a full ISO / has an explicit offset.
  if (/[Zz]$/.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  // 'YYYY-MM-DD HH:MM(:SS)' -> local time
  const local = trimmed.replace(' ', 'T');
  const parsed = new Date(local.length === 16 ? `${local}:00` : local);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function latestEventFor(statuses: string[], history?: StatusEvent[]): StatusEvent | null {
  if (!history?.length) return null;
  const wanted = statuses.map(s => s.toLowerCase());
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (wanted.includes(history[i].status.toLowerCase())) return history[i];
  }
  return null;
}

export function hasRolled(order: Order, trip?: Trip | null): boolean {
  if (trip?.startedAt) return true;
  return !!latestEventFor(ROLLED_STATUSES, order.statusHistory);
}

/** When the goods actually arrived, from whichever record recorded it. */
export function deliveredAt(order: Order, trip?: Trip | null): Date | null {
  // Each source must go through `parseTimestamp` — `StatusEvent.at` is a raw
  // string, so reading `.at` directly would return `string` and break the
  // `Date` contract of this function.
  return (
    parseTimestamp(trip?.completedAt) ??
    parseTimestamp(latestEventFor(DELIVERED_STATUSES, order.statusHistory)?.at) ??
    parseTimestamp(order.podAt)
  );
}

/**
 * Resolve the timestamp the EDD is measured from.
 *
 * FALLBACK CHAIN — priority is deliberate and must not be reordered, because
 * each step is strictly more accurate than the next:
 *
 *   1. `trip.startedAt`   — the driver actually set off. Most accurate.
 *   2. `order.statusHistory` entry for the latest of
 *      'Loaded' / 'In Transit' / 'At Destination' / 'Unloading' /
 *      'Delivered' / 'Completed' — recorded by whatever advanced the order
 *      (admin, driver, or the order/customer service). For a completed order
 *      with no `Trip.startedAt`, this is the 'Delivered' timestamp, which keeps
 *      a finished order's EDD realistic instead of appearing days late purely
 *      because the seed never wrote a start time.
 *   3. `order.orderDate`  — date-only, so it is anchored at 00:00 local. Last
 *      resort: it makes the EDD look artificially late, which is why it is
 *      only reached when no better source exists.
 *
 * Returns `null` when none of the three carry a parseable timestamp.
 */
export function resolveEDDAnchor(
  order: Order,
  trip?: Trip | null
): { anchor: Date | null; source: EDDAnchorSource | null } {
  const started = parseTimestamp(trip?.startedAt);
  if (started) return { anchor: started, source: 'trip.startedAt' };

  const rolled = latestEventFor(ROLLED_STATUSES, order.statusHistory);
  const fromHistory = parseTimestamp(rolled?.at);
  if (fromHistory) return { anchor: fromHistory, source: 'statusHistory' };

  const ordered = parseTimestamp(order.orderDate);
  if (ordered) return { anchor: ordered, source: 'orderDate' };

  return { anchor: null, source: null };
}

/** Format an EDD Date for display using the app's single locale source. */
export function formatEDD(value: Date): string {
  return value.toLocaleString(LOCALE.localeTag, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

const MINUTE_MS = 60_000;

/**
 * Human variance suffix for the EDD pill, e.g. "1h 12m late" / "20m early".
 * Returns undefined inside the tolerance band (or with no measurement), so
 * the pill reads just "On Time" when there is nothing worth saying.
 */
export function formatVariance(minutes: number | null): string | undefined {
  if (minutes === null || Math.abs(minutes) <= EDD_TOLERANCE_MINUTES) return undefined;
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  const magnitude = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  return minutes > 0 ? `${magnitude} late` : `${magnitude} early`;
}

/**
 * Derive the Estimated Delivery Date for an order.
 *
 *   target = anchor + (distanceKm / 60) hours
 *            + loading buffer (only while the truck has not rolled yet)
 *            + unloading buffer (always)
 *
 * Status is a variance check against the target, with a +/-30 min grace band:
 *   - `Scheduled`  not dispatched yet (no `startedAt`, no rolled history) —
 *                  there is nothing to compare, so no badge is shown.
 *   - `On Time`    delivered/now within the band.
 *   - `Early`      completed and delivered before the band. Only meaningful
 *                  once the goods have arrived, so it never applies in flight.
 *   - `Delayed`    past the target by more than the band.
 */
export function calculateEDD(order: Order, trip?: Trip | null): EDDResult {
  const { anchor, source } = resolveEDDAnchor(order, trip);
  if (!anchor) {
    return {
      target: null,
      display: 'EDD unavailable',
      status: 'Scheduled',
      anchor: null,
      anchorSource: null,
      varianceMinutes: null,
    };
  }

  const rolled = hasRolled(order, trip);
  const driveMs = (order.distanceKm ?? 0) / DEFAULT_AVG_SPEED_KMH * 60 * MINUTE_MS;
  const loadingMs = rolled ? 0 : LOADING_BUFFER_MINUTES * MINUTE_MS;
  const unloadingMs = UNLOADING_BUFFER_MINUTES * MINUTE_MS;
  const target = new Date(anchor.getTime() + driveMs + loadingMs + unloadingMs);

  // Not dispatched yet: show the target, no variance badge.
  if (!rolled) {
    return {
      target,
      display: formatEDD(target),
      status: 'Scheduled',
      anchor,
      anchorSource: source,
      varianceMinutes: null,
    };
  }

  const actual = deliveredAt(order, trip);
  const completed = !!actual;
  const compareAt = actual ?? new Date();
  const deltaMin = (compareAt.getTime() - target.getTime()) / MINUTE_MS;

  let status: EDDStatus = 'On Time';
  if (deltaMin > EDD_TOLERANCE_MINUTES) {
    status = 'Delayed';
  } else if (completed && deltaMin < -EDD_TOLERANCE_MINUTES) {
    status = 'Early';
  }

  return {
    target,
    display: formatEDD(target),
    status,
    anchor,
    anchorSource: source,
    varianceMinutes: Math.round(deltaMin),
  };
}