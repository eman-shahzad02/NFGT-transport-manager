import * as Location from 'expo-location';
import { dataRepository } from './dataRepository';
import { storageService } from './storage';
import {
  Driver,
  DriverDocument,
  Expense,
  Order,
  OrderWorkflowStatus,
  Trip,
  TripCheckIn,
  Vehicle,
} from '../types/data';
import { User } from '../types/user';
import { TRIP_BY_WORKFLOW, legacyToWorkflow, workflowProgressPct } from '../constants/orderStatus';
import { effectiveWorkflowStatus, transition } from './orderTransition';
import { normalizeDocType } from './documentService';

/**
 * Driver panel domain service.
 *
 * Slices the shared local repository (AsyncStorage via dataRepository) down to
 * the records that belong to the logged-in driver and owns every mutation the
 * driver panel performs on orders/trips/expenses/documents. No second storage
 * system is created - admin/customer/driver all read the same stores.
 */

/** Share of the order amount credited to the driver per completed delivery. */
export const DRIVER_EARNINGS_SHARE = 0.35;
/* ------------------------------------------------------------------ */
/* Snapshot                                                            */
/* ------------------------------------------------------------------ */

export interface DriverSnapshot {
  /** Profile row from the shared drivers store (null when unseeded). */
  driver: Driver | null;
  /** Vehicle currently assigned to this driver in the fleet store. */
  vehicle: Vehicle | null;
  orders: Order[];
  trips: Trip[];
  expenses: Expense[];
  documents: DriverDocument[];
}

function matchesDriver(
  user: User,
  record: { driverName?: string; driver?: string }
): boolean {
  return record.driverName === user.name || record.driver === user.name;
}

export async function loadDriverSnapshot(user: User): Promise<DriverSnapshot> {
  const [drivers, vehicles, orders, trips, expenses, documents] =
    await Promise.all([
      dataRepository.getDrivers(),
      dataRepository.getVehicles(),
      dataRepository.getOrders(),
      dataRepository.getTrips(),
      dataRepository.getExpenses(),
      dataRepository.getDriverDocuments(),
    ]);

  const driver =
    drivers.find(d => d.id === user.driverId) ??
    drivers.find(d => d.name === user.name) ??
    null;

  return {
    driver,
    vehicle: driver
      ? vehicles.find(v => v.driver === driver.name) ?? null
      : null,
    orders: orders.filter(o => matchesDriver(user, o)),
    trips: trips.filter(t => matchesDriver(user, t)),
    expenses: expenses.filter(e => e.recordedBy === user.driverId),
    documents: documents.filter(d => d.driverId === user.driverId),
  };
}

/* ------------------------------------------------------------------ */
/* Workflow helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Fine-grained workflow label (legacy-safe).
 *
 * Re-exported from the single canonical implementation in `orderTransition`
 * (audit Risk 9) — this used to be duplicated verbatim in two services, which
 * is how the driver and customer panels came to disagree about an order.
 */
export { effectiveWorkflowStatus } from './orderTransition';

/** Canonical timestamp used across statusHistory entries ("YYYY-MM-DD HH:mm"). */
export function formatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * Driver-facing execution steps mapped onto the canonical transport workflow.
 * The canonical status is what gets written to `workflowStatus` /
 * `statusHistory`, which is exactly what the customer tracking screen renders.
 */
export type DriverStep =
  | 'assigned'
  | 'enroute'
  | 'picked-up'
  | 'in-transit'
  | 'delivered';

export interface DriverStepDef {
  key: DriverStep;
  label: string;
  workflow: OrderWorkflowStatus;
  /** Extra canonical event appended together with `workflow` (final step). */
  extraWorkflow?: OrderWorkflowStatus;
  description: string;
}

export const DRIVER_STEPS: readonly DriverStepDef[] = [
  {
    key: 'assigned',
    label: 'Job Accepted',
    workflow: 'Driver Assigned',
    description: 'You accepted this job.',
  },
  {
    key: 'enroute',
    label: 'En Route to Pickup',
    workflow: 'Loading Pending',
    description: 'Heading to the loading point.',
  },
  {
    key: 'picked-up',
    label: 'Picked Up',
    workflow: 'Loaded',
    description: 'Cargo loaded at pickup.',
  },
  {
    key: 'in-transit',
    label: 'Start Transit',
    workflow: 'In Transit',
    description: 'On the road to the destination.',
  },
  {
    key: 'delivered',
    label: 'Confirm Delivery',
    workflow: 'Delivered',
    extraWorkflow: 'Completed',
    description: 'Cargo handed over at destination.',
  },
];

const STEP_BY_WORKFLOW: Record<string, DriverStep> = {
  'Driver Assigned': 'assigned',
  'Loading Pending': 'enroute',
  Loading: 'enroute',
  Loaded: 'picked-up',
  'In Transit': 'in-transit',
  'At Destination': 'in-transit',
  Unloading: 'in-transit',
};

/** Current driver step for an ongoing order (-1 when unknown). */
export function currentStepIndex(order: Order): number {
  const wf = effectiveWorkflowStatus(order);
  if (wf === 'Completed' || wf === 'Delivered') return DRIVER_STEPS.length - 1;
  const step = STEP_BY_WORKFLOW[wf];
  return step ? DRIVER_STEPS.findIndex(s => s.key === step) : -1;
}

const COARSE_STATUS_BY_STEP: Record<DriverStep, Order['status']> = {
  assigned: 'confirmed',
  enroute: 'confirmed',
  'picked-up': 'confirmed',
  'in-transit': 'in-transit',
  delivered: 'completed',
};

const TRIP_STATUS_BY_STEP: Record<DriverStep, Trip['status']> = {
  assigned: 'pending',
  enroute: 'pending',
  'picked-up': 'pending',
  'in-transit': 'in-transit',
  delivered: 'completed',
};

/**
 * Advance an order/trip pair to the given driver step.
 *
 * Deprecated as a patch BUILDER: `advanceOrderStep` now routes through the
 * canonical `transition()` helper, which derives `status` / `progressPct` /
 * `Trip.status` from `workflowStatus` in one place (audit Risk 9). This
 * function is retained only for callers that need the computed values without
 * performing the write.
 */
export function buildStepUpdate(
  order: Order,
  trip: Trip | undefined,
  step: DriverStepDef,
  when: Date = new Date()
): { order: Partial<Order>; trip: Partial<Trip> } {
  const at = formatTimestamp(when);
  const previousCount = (order.statusHistory ?? []).length;
  const history = [...(order.statusHistory ?? []), { status: step.workflow, at }];
  if (step.extraWorkflow) history.push({ status: step.extraWorkflow, at });

  const finalWorkflow = step.extraWorkflow ?? step.workflow;

  const orderUpdates: Partial<Order> = {
    status: COARSE_STATUS_BY_STEP[step.key],
    workflowStatus: finalWorkflow,
    progressPct: workflowProgressPct(finalWorkflow),
    statusHistory: history,
  };
  if (step.key === 'delivered') orderUpdates.eta = undefined;

  const tripUpdates: Partial<Trip> = {};
  if (trip) {
    tripUpdates.status = TRIP_STATUS_BY_STEP[step.key];
    tripUpdates.progressPct = orderUpdates.progressPct;
    tripUpdates.history = [
      ...(trip.history ?? []),
      ...history.slice(previousCount),
    ];
    tripUpdates.updatedAt = when.toISOString();
    if (step.key === 'in-transit') tripUpdates.startedAt = when.toISOString();
    if (step.key === 'delivered') {
      tripUpdates.completedAt = when.toISOString();
      tripUpdates.driverEarnings = tripEarningsFor(order);
    }
  }

  return { order: orderUpdates, trip: tripUpdates };
}

/**
 * Persist a driver step change for an order (+ its linked trip, when any).
 *
 * Now routes through the canonical `transition()` helper (audit Risk 9): it
 * derives `status`, `progressPct` and `Trip.status` from `workflowStatus` in
 * one place, so a driver "Confirm Delivery" can no longer leave the order
 * `completed` while its trip stays `in-transit` (defect I4 — which silently
 * dropped the delivery from `buildEarningsLedger`).
 */
export async function advanceOrderStep(
  order: Order,
  step: DriverStepDef
): Promise<void> {
  const finalWorkflow = step.extraWorkflow ?? step.workflow;
  const when = new Date();

  // The 'delivered' step emits two canonical events (Delivered, then Completed);
  // transition() writes the terminal one and we append the intermediate label.
  const extraOrderPatch: Partial<Order> | undefined = step.extraWorkflow
    ? {
        statusHistory: [
          ...(order.statusHistory ?? []),
          { status: step.workflow, at: formatTimestamp(when) },
        ],
      }
    : undefined;

  const extraTripPatch: Partial<Trip> = { startedAt: when.toISOString() };
  if (step.key === 'delivered') {
    extraTripPatch.completedAt = when.toISOString();
    extraTripPatch.driverEarnings = tripEarningsFor(order);
  }

  await transition(order, finalWorkflow, {
    when,
    extraOrderPatch,
    extraTripPatch,
    note: step.description,
  });
}

/* ------------------------------------------------------------------ */
/* Job assignments                                                     */
/* ------------------------------------------------------------------ */

export interface JobBuckets {
  /** Assigned to me, awaiting accept/reject. */
  pending: Order[];
  /** Accepted by me and still under way. */
  active: Order[];
  /** Rejected by me. */
  rejected: Order[];
  /** Finished deliveries. */
  completed: Order[];
}

export function bucketJobs(orders: Order[]): JobBuckets {
  const buckets: JobBuckets = {
    pending: [],
    active: [],
    rejected: [],
    completed: [],
  };

  orders.forEach(o => {
    if (o.status === 'completed' || o.status === 'cancelled') {
      if (o.jobState !== 'rejected') buckets.completed.push(o);
      return;
    }
    switch (o.jobState) {
      case 'rejected':
        buckets.rejected.push(o);
        break;
      case 'pending':
        buckets.pending.push(o);
        break;
      case 'accepted':
        buckets.active.push(o);
        break;
      default:
        // Legacy records already under way count as accepted implicitly.
        buckets.active.push(o);
    }
  });

  return buckets;
}

/** Orders with no driver yet that the driver may claim from the board. */
export async function loadOpenJobPool(): Promise<Order[]> {
  const orders = await dataRepository.getOrders();
  return orders.filter(
    o =>
      !o.driverName &&
      !o.loadId &&
      (o.status === 'pending' || o.status === 'confirmed')
  );
}

/** Accept a job assigned to me (or claim it from the open pool). */
export async function acceptJob(
  order: Order,
  user: User,
  vehicleNumber?: string
): Promise<void> {
  await dataRepository.updateOrder(order.id, {
    driverName: user.name,
    vehicleNumber: order.vehicleNumber ?? vehicleNumber,
    jobState: 'accepted',
    progressPct: Math.max(
      order.progressPct ?? 0,
      workflowProgressPct('Driver Assigned')
    ),
  });

  // Derive `status` (and history) from the workflow via the canonical helper.
  // This is defect I6: previously only `workflowStatus` was written, so an
  // accepted order kept `status: 'pending'` and reappeared in
  // `loadOpenJobPool()` (which filters on the coarse axis), letting a second
  // driver claim the same job.
  await transition(order, 'Driver Assigned', {
    note: `Accepted by ${user.name}`,
    mirrorTrip: false,
  });

  // Ensure a trip record exists so the assignment appears across panels.
  const trips = await dataRepository.getTrips();
  if (!trips.some(t => t.orderId === order.id)) {
    await dataRepository.addTrip({
      customer: order.customer,
      driver: user.name,
      vehicle: order.vehicleNumber ?? vehicleNumber ?? '-',
      pickup: order.pickup,
      delivery: order.delivery,
      status: 'pending',
      orderId: order.id,
      eta: order.eta,
      distanceKm: order.distanceKm,
      progressPct: order.progressPct,
      updatedAt: new Date().toISOString(),
    });
  }

  await syncTripFromOrder(order.id);
}

/** Reject a job assigned to me; ops keeps visibility via a history note. */
export async function rejectJob(order: Order): Promise<void> {
  const at = formatTimestamp();
  await dataRepository.updateOrder(order.id, {
    jobState: 'rejected',
    statusHistory: [
      ...(order.statusHistory ?? []),
      { status: 'Driver Assigned', at, note: 'Rejected by driver' },
    ],
  });
}

/**
 * Mirror the order's non-status fields onto its linked trip.
 *
 * `Trip.status` is now DERIVED from `workflowStatus` via TRIP_BY_WORKFLOW
 * (Risk 9) rather than re-derived here from the coarse axis — the old version
 * only recognised 'In Transit', so a 'Delivered'/'Unloading' order silently
 * reset its trip back to 'pending'.
 */
async function syncTripFromOrder(orderId: string): Promise<void> {
  const [orders, trips] = await Promise.all([
    dataRepository.getOrders(),
    dataRepository.getTrips(),
  ]);
  const order = orders.find(o => o.id === orderId);
  const trip = trips.find(t => t.orderId === orderId);
  if (!order || !trip) return;

  const wf = effectiveWorkflowStatus(order);
  await dataRepository.updateTrip(trip.id, {
    driver: order.driverName ?? trip.driver,
    vehicle: order.vehicleNumber ?? trip.vehicle,
    eta: order.eta,
    distanceKm: order.distanceKm,
    progressPct: order.progressPct,
    status: TRIP_BY_WORKFLOW[wf],
    updatedAt: new Date().toISOString(),
  });
}

/* ------------------------------------------------------------------ */
/* GPS check-in                                                        */
/* ------------------------------------------------------------------ */

/**
 * Request foreground location permission and capture a one-shot position.
 * Resolves `null` when permissions are denied or GPS is unavailable, letting
 * the caller fall back to a timestamp-only check-in.
 */
export async function captureGpsPosition(): Promise<{
  lat: number;
  lng: number;
  accuracyM?: number;
} | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== Location.PermissionStatus.GRANTED) return null;
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      lat: Number(position.coords.latitude.toFixed(6)),
      lng: Number(position.coords.longitude.toFixed(6)),
      accuracyM: position.coords.accuracy
        ? Math.round(position.coords.accuracy)
        : undefined,
    };
  } catch (error) {
    console.error('GPS capture failed:', error);
    return null;
  }
}

/** Append a check-in to the trip linked to an order. */
export async function recordCheckIn(
  orderId: string,
  type: TripCheckIn['type'],
  coords: { lat: number; lng: number; accuracyM?: number } | null
): Promise<TripCheckIn> {
  const when = new Date();
  const checkIn: TripCheckIn = {
    id: `CI-${Date.now().toString(36).toUpperCase()}`,
    type,
    at: formatTimestamp(when),
    atIso: when.toISOString(),
    ...(coords
      ? {
          coords: { lat: coords.lat, lng: coords.lng },
          accuracyM: coords.accuracyM,
        }
      : {}),
  };

  const trips = await dataRepository.getTrips();
  const trip = trips.find(t => t.orderId === orderId);
  if (trip) {
    await dataRepository.updateTrip(trip.id, {
      checkIns: [...(trip.checkIns ?? []), checkIn],
      updatedAt: when.toISOString(),
    });
  }
  return checkIn;
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

export type EarningsRange = 'day' | 'week' | 'month' | 'all';

export const EARNINGS_RANGE_LABELS: Record<EarningsRange, string> = {
  day: 'Today',
  week: 'This Week',
  month: 'This Month',
  all: 'All Time',
};

export interface EarningsEntry {
  trip: Trip;
  order: Order | undefined;
  amount: number;
  completedAt: Date | null;
}

export function tripEarningsFor(order: Order): number {
  const amount = Number(order.amount);
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * DRIVER_EARNINGS_SHARE);
}

function entryDate(trip: Trip): Date | null {
  const raw = trip.completedAt ?? trip.updatedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export function buildEarningsLedger(
  trips: Trip[],
  orders: Order[]
): EarningsEntry[] {
  return trips
    .filter(t => t.status === 'completed')
    .map(trip => {
      const order = orders.find(o => o.id === trip.orderId);
      const amount =
        trip.driverEarnings !== undefined
          ? trip.driverEarnings
          : order
            ? tripEarningsFor(order)
            : 0;
      return { trip, order, amount, completedAt: entryDate(trip) };
    })
    .sort(
      (a, b) =>
        (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0)
    );
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(): Date {
  const d = startOfToday();
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - ((day + 6) % 7)); // Monday-based week
  return d;
}

function startOfMonth(): Date {
  const d = startOfToday();
  d.setDate(1);
  return d;
}

export function filterEntriesByRange(
  entries: EarningsEntry[],
  range: EarningsRange
): EarningsEntry[] {
  if (range === 'all') return entries;
  const from =
    range === 'day'
      ? startOfToday()
      : range === 'week'
        ? startOfWeek()
        : startOfMonth();
  return entries.filter(e => (e.completedAt?.getTime() ?? 0) >= from.getTime());
}

export function sumEarnings(entries: EarningsEntry[]): number {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

/* ------------------------------------------------------------------ */
/* Dashboard stats                                                     */
/* ------------------------------------------------------------------ */

export interface DriverStats {
  activeOrder: Order | null;
  activeTrip: Trip | null;
  completedTrips: number;
  pendingJobs: number;
  rating: number | null;
  earningsDay: number;
  earningsWeek: number;
  earningsMonth: number;
  earningsTotal: number;
  ledger: EarningsEntry[];
  expensesTotal: number;
  netEarnings: number;
}

export function computeDriverStats(snapshot: DriverSnapshot): DriverStats {
  const buckets = bucketJobs(snapshot.orders);
  const activeOrder =
    [...buckets.active, ...buckets.pending].find(
      o => effectiveWorkflowStatus(o) !== 'Cancelled'
    ) ?? null;
  const activeTrip = activeOrder
    ? snapshot.trips.find(t => t.orderId === activeOrder.id) ?? null
    : null;

  const ledger = buildEarningsLedger(snapshot.trips, snapshot.orders);
  const earningsTotal = sumEarnings(ledger);

  const expensesTotal = snapshot.expenses
    .filter(e => e.status !== 'rejected')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return {
    activeOrder,
    activeTrip,
    completedTrips: ledger.length,
    pendingJobs: buckets.pending.length,
    rating: snapshot.driver?.rating ?? null,
    earningsDay: sumEarnings(filterEntriesByRange(ledger, 'day')),
    earningsWeek: sumEarnings(filterEntriesByRange(ledger, 'week')),
    earningsMonth: sumEarnings(filterEntriesByRange(ledger, 'month')),
    earningsTotal,
    ledger,
    expensesTotal,
    netEarnings: earningsTotal - expensesTotal,
  };
}

/* ------------------------------------------------------------------ */
/* Expenses & documents                                                */
/* ------------------------------------------------------------------ */

export const EXPENSE_CATEGORIES = [
  'Fuel',
  'Tolls',
  'Maintenance',
  'Meals',
  'Other',
] as const;

export async function addExpense(entry: {
  description: string;
  amount: number;
  category: string;
  tripId?: string;
  user: User;
}): Promise<Expense> {
  return dataRepository.addExpense({
    description: entry.description,
    amount: entry.amount,
    category: entry.category,
    date: formatTimestamp().slice(0, 10),
    status: 'pending',
    tripId: entry.tripId,
    recordedBy: entry.user.driverId,
    recordedByName: entry.user.name,
  });
}

export const DOCUMENT_TYPES = [
  'Driving License',
    'Vehicle Registration',
  'Emirates ID / ID Card',
  'Insurance Papers',
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export async function addDriverDocument(doc: {
  driverId: string;
  type: string;
  uri: string;
  fileName?: string;
  sizeKb?: number;
}): Promise<DriverDocument> {
  return dataRepository.addDriverDocument({
    ...doc,
    // Union value used for requirement matching + the expiry dashboard.
    docType: normalizeDocType(doc.type),
    uploadedAt: new Date().toISOString(),
  });
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export interface DriverProfileUpdates {
  name?: string;
  phone?: string;
  address?: string;
  photoUri?: string | null;
}

/**
 * Persist profile edits to the shared drivers store, cascade a name change
 * through orders/trips (so the customer tracking header follows along), and
 * refresh the cached auth session.
 */
export async function saveDriverProfile(
  user: User,
  updates: DriverProfileUpdates
): Promise<User> {
  const drivers = await dataRepository.getDrivers();
  const mine =
    drivers.find(d => d.id === user.driverId) ??
    drivers.find(d => d.name === user.name) ??
    null;

  const oldName = mine?.name ?? user.name;
  const newName = updates.name?.trim();

  if (mine) {
    const patch: Partial<Driver> = {};
    if (newName) patch.name = newName;
    if (updates.phone !== undefined) patch.phone = updates.phone.trim();
    if (updates.address !== undefined) patch.address = updates.address.trim();
    if (updates.photoUri === null) patch.photoUri = undefined;
    else if (updates.photoUri !== undefined) patch.photoUri = updates.photoUri;
    await dataRepository.updateDriver(mine.id, patch);
  }

  // Cascade renames so every panel shows the same identity.
  if (newName && newName !== oldName) {
    const [orders, trips] = await Promise.all([
      dataRepository.getOrders(),
      dataRepository.getTrips(),
    ]);
    await Promise.all([
      ...orders
        .filter(o => o.driverName === oldName)
        .map(o => dataRepository.updateOrder(o.id, { driverName: newName })),
      ...trips
        .filter(t => t.driver === oldName)
        .map(t => dataRepository.updateTrip(t.id, { driver: newName })),
    ]);
  }

  const refreshed: User = { ...user, name: newName || user.name };
  await storageService.saveUser(refreshed);
  return refreshed;
}





