/**
 * geoService — approximate geographic helpers for the Load Board.
 *
 * `Load` stores NO coordinates: `from` / `to` / `state` are free-text city or
 * area strings (e.g. `'Mussafah Industrial Area, Abu Dhabi'`). Distance
 * sorting therefore needs a static name → coordinate lookup plus a haversine
 * computation.
 *
 * DESIGN RULES (deliberate, please keep them):
 *
 * 1. **Never guess.** `resolveCityCoordinates()` returns `null` for a string it
 *    does not recognise. It must NOT fall back to a default city. The dead
 *    `trackingService.getCityCoordinates()` does exactly that
 *    (`cities[city] || cities['Abu Dhabi']`), which would have shown a
 *    confident, entirely fabricated distance for every unrecognised city.
 *    Callers must render "distance unknown" instead.
 *
 * 2. **Straight-line only.** `haversineKm()` is a great-circle distance
 *    between two points. It is NOT road/travel distance and is routinely
 *    shorter than a real route. All formatting goes through
 *    `formatApproxDistanceKm()`, which prefixes "~" so the UI never implies
 *    precision it does not have.
 *
 * 3. **No permission logic here.** Device location is requested by the screen
 *    through `driverService.captureGpsPosition()` — the single existing
 *    expo-location entry point in the app — so there is exactly one permission
 *    flow to reason about.
 */

/** An approximate WGS84 point. */
export interface CityPoint {
  lat: number;
  lng: number;
}

/**
 * Approximate city / area centres, keyed by their NORMALISED (lower-cased,
 * whitespace-collapsed) name.
 *
 * Coordinate provenance:
 *  - `mussafah*` and `al dhafra` verified against Wikipedia (Mussafah 24.333,
 *    54.517 — Muṣaffah Aṣ-Ṣanāʿiyah, the industrial district; Al Dhafra /
 *    Al Gharbia 23.650, 53.700 — the western region, seat Madinat Zayed).
 *  - the remaining UAE + GCC entries are the values already used by
 *    `trackingService`'s city table, carried over so the two agree instead of
 *    contradicting each other.
 *
 * Coverage is intentionally UAE-centric and covers every distinct city/area
 * string that appears in the seed `Load.from` / `Load.state` values, plus the
 * GCC capitals that appear in `Load.to`. Adding a place means adding it here;
 * it is never inferred at runtime.
 */
export const CITY_COORDINATES: Readonly<Record<string, CityPoint>> = {
  // ---- UAE ----
  'abu dhabi': { lat: 24.4539, lng: 54.3773 },
  mussafah: { lat: 24.333, lng: 54.517 },
  // Same industrial district as `mussafah`, listed separately because the seed
  // loads write it out in full ('Mussafah Industrial Area, Abu Dhabi').
  'mussafah industrial area': { lat: 24.333, lng: 54.517 },
  dubai: { lat: 25.2048, lng: 55.2708 },
  'jebel ali': { lat: 24.9908, lng: 55.1002 },
  sharjah: { lat: 25.3463, lng: 55.4209 },
  ajman: { lat: 25.4052, lng: 55.5139 },
  'al ain': { lat: 24.2075, lng: 55.7447 },
  ruwais: { lat: 23.9693, lng: 52.5366 },
  fujairah: { lat: 25.1288, lng: 56.3265 },
  kizad: { lat: 24.4026, lng: 54.4241 },
  'khalifa port': { lat: 24.4386, lng: 54.4906 },
  // Western region of the Abu Dhabi emirate (seed `state` for the Ruwais loads).
  'al dhafra': { lat: 23.65, lng: 53.7 },
  // ---- GCC destinations ----
  riyadh: { lat: 24.7136, lng: 46.6753 },
  jeddah: { lat: 21.4858, lng: 39.1925 },
  dammam: { lat: 26.4207, lng: 50.0888 },
  madinah: { lat: 24.5247, lng: 39.5692 },
  doha: { lat: 25.2854, lng: 51.531 },
  muscat: { lat: 23.588, lng: 58.3829 },
  salalah: { lat: 17.0151, lng: 54.0924 },
  'kuwait city': { lat: 29.3759, lng: 47.9774 },
};

/** Label shown when a load's origin has no coordinate in the table. */
export const DISTANCE_UNKNOWN_LABEL = 'Distance unknown';

/** Lower-case + collapse runs of whitespace so keys can be compared safely. */
function normaliseLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Resolve a free-text place label to an approximate coordinate.
 *
 * Tries the whole label first, then the leading comma segment — `'Mussafah,
 * Abu Dhabi'` resolves via the segment `'Mussafah'`. Returns `null` when
 * nothing matches (see DESIGN RULE 1).
 */
export function resolveCityCoordinates(label?: string | null): CityPoint | null {
  if (!label) return null;
  const cleaned = normaliseLabel(label);
  if (!cleaned) return null;

  const direct = CITY_COORDINATES[cleaned];
  if (direct) return direct;

  const leadingSegment = cleaned.split(',')[0].trim();
  if (leadingSegment && leadingSegment !== cleaned) {
    const segment = CITY_COORDINATES[leadingSegment];
    if (segment) return segment;
  }

  return null;
}

/**
 * Great-circle (haversine) distance in kilometres between two points.
 * Same Earth radius (6371 km) and formula as `trackingService`, which is the
 * established convention in this codebase.
 */
export function haversineKm(a: CityPoint, b: CityPoint): number {
  const R = 6371;
  const dLat = (b.lat - a.lat) * (Math.PI / 180);
  const dLng = (b.lng - a.lng) * (Math.PI / 180);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(a.lat * (Math.PI / 180)) *
      Math.cos(b.lat * (Math.PI / 180)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

/**
 * Approximate straight-line distance from the device to a load's pickup area.
 *
 * Prefers the `Load.from` locality and falls back to `Load.state` (the bare
 * emirate/city) so a load is only "unknown" when BOTH are unmapped.
 *
 * @returns kilometres, or `null` when the origin cannot be located — the
 *          caller must then show `DISTANCE_UNKNOWN_LABEL`.
 */
export function approxDistanceKm(
  fromLabel: string,
  stateLabel: string | undefined,
  device: CityPoint
): number | null {
  const origin =
    resolveCityCoordinates(fromLabel) ?? resolveCityCoordinates(stateLabel);
  if (!origin) return null;
  return haversineKm(device, origin);
}

/**
 * Format an approximate distance for display.
 *
 * The leading "~" is load-bearing: this is a straight-line distance to an
 * approximate city-centre coordinate, not a road distance. Values under 10 km
 * keep one decimal (otherwise a 1 km rounding error dominates), larger values
 * round to the nearest kilometre.
 */
export function formatApproxDistanceKm(km: number): string {
  const value = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
  return `~${value} km`;
}