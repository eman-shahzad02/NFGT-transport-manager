import { dataRepository } from './dataRepository';
import { formatCurrency } from '../utils/currency';
import {
  Bid,
  Document,
  Driver,
  DriverDocument,
  Load,
  Notification,
  Order,
  Transporter,
  Trip,
  Vehicle,
} from '../types/data';
import { User } from '../types/user';
import { storageService } from './storage';
import {
  DRIVER_EARNINGS_SHARE,
  DRIVER_STEPS,
  DriverStepDef,
  advanceOrderStep,
  currentStepIndex,
} from './driverService';
import { TRIP_BY_WORKFLOW } from '../constants/orderStatus';
import { effectiveWorkflowStatus, transition } from './orderTransition';
import type { IconName } from '../components/Icon';
import type { ActivityItem } from '../components/ui/ActivityFeed';

/**
 * Transporter / fleet-owner domain service.
 *
 * Slices the shared repository down to records owned by the logged-in
 * transporter and owns every mutation this panel performs. Status updates are
 * delegated to the SAME driverService workflow engine used by the Driver
 * panel, guaranteeing Admin dashboard / Customer tracking stay in sync.
 */

/** Transporter keeps the order value net of the driver's share. */
export const TRANSPORTER_MARGIN = 1 - DRIVER_EARNINGS_SHARE;

/* ------------------------------------------------------------------ */
/* Ownership + snapshot                                                */
/* ------------------------------------------------------------------ */

interface OwnerRef {
  transporterId?: string;
  transporterName?: string;
}

function matchesTransporter(user: User, rec: OwnerRef): boolean {
  if (rec.transporterId && user.transporterId) {
    return rec.transporterId === user.transporterId;
  }
  return rec.transporterName === user.name;
}

export interface TransporterSnapshot {
  profile: Transporter | null;
  /** Fleet owned / operated by this transporter. */
  vehicles: Vehicle[];
  drivers: Driver[];
  orders: Order[];
  trips: Trip[];
  /** Full marketplace — the board is shared, not scoped. */
  loads: Load[];
  bids: Bid[];
  driverDocs: DriverDocument[];
}

export async function loadTransporterSnapshot(
  user: User
): Promise<TransporterSnapshot> {
  const [drivers, vehicles, orders, trips, loads, bids, transporters, driverDocs] =
    await Promise.all([
      dataRepository.getDrivers(),
      dataRepository.getVehicles(),
      dataRepository.getOrders(),
      dataRepository.getTrips(),
      dataRepository.getLoads(),
      dataRepository.getBids(),
      dataRepository.getTransporters(),
      dataRepository.getDriverDocuments(),
    ]);

  const profile =
    transporters.find(t => t.id === user.transporterId) ??
    transporters.find(t => t.name === user.name) ??
    null;

  // Pass 1: directly stamped records.
  let myDrivers = drivers.filter(d => matchesTransporter(user, d));
  let myVehicles = vehicles.filter(v => matchesTransporter(user, v));

  const expand = () => {
    const names = new Set<string>(myDrivers.map(d => d.name));
    myVehicles.forEach(v => names.add(v.driver));
    return {
      names,
      plates: new Set<string>(myVehicles.map(v => v.number)),
    };
  };

  expand();
  const { names: driverNames, plates } = expand();

  // Orders/trips belong to me when stamped, or fulfilled by my fleet.
  const myOrders = orders.filter(
    o =>
      matchesTransporter(user, o) ||
      (!!o.vehicleNumber && plates.has(o.vehicleNumber)) ||
      (!!o.driverName && driverNames.has(o.driverName))
  );
  const orderIds = new Set(myOrders.map(o => o.id));
  const myTrips = trips.filter(
    t =>
      matchesTransporter(user, t) ||
      (!!t.vehicle && plates.has(t.vehicle)) ||
      (!!t.driver && driverNames.has(t.driver)) ||
      (!!t.orderId && orderIds.has(t.orderId))
  );
  const myBids = bids.filter(b => matchesTransporter(user, b));

  return {
    profile,
    vehicles: myVehicles,
    drivers: myDrivers,
    orders: myOrders,
    trips: myTrips,
    loads,
    bids: myBids,
    driverDocs,
  };
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

/** `Order.amount` is a number; kept tolerant of pre-migration records. */
export function orderAmount(order?: Order | null): number {
  const n = Number(order?.amount);
  return Number.isFinite(n) ? n : 0;
}

/** Transporter share of an order value (net of the driver's recorded cut). */
export function tripMargin(order?: Order | null, trip?: Trip | null): number {
  const total = orderAmount(order);
  if (total <= 0) return 0;
  if (trip?.driverEarnings != null) {
    return Math.max(0, total - trip.driverEarnings);
  }
  return Math.round(total * TRANSPORTER_MARGIN);
}

export interface LedgerEntry {
  key: string;
  title: string;
  subtitle: string;
  at: Date | null;
  amount: number;
  order: Order;
  trip: Trip;
}

function entryDate(trip: Trip): Date | null {
  const raw = trip.completedAt ?? trip.updatedAt;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

/** Completed-delivery earnings ledger, newest first. */
export function buildLedger(orders: Order[], trips: Trip[]): LedgerEntry[] {
  return trips
    .filter(t => t.status === 'completed')
    .map(trip => {
      const order = orders.find(o => o.id === trip.orderId);
      return {
        key: `earn-${trip.id}`,
        title: `${trip.pickup} → ${trip.delivery}`,
        subtitle: `${trip.id}${order ? ` · ${order.customer}` : ''}`,
        at: entryDate(trip),
        amount: tripMargin(order, trip),
        order: order as Order,
        trip,
      };
    })
    .filter(e => !!e.order)
    .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
}

export type RangeKey = 'month' | 'week' | 'lastmonth' | 'all';

export function rangeStart(key: RangeKey): Date | null {
  const now = new Date();
  if (key === 'all') return null;
  if (key === 'week') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday-based week
    return d;
  }
  if (key === 'lastmonth') {
    return new Date(now.getFullYear(), now.getMonth() - 1, 1);
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function filterByRange<T extends { at: Date | null }>(
  entries: T[],
  range: RangeKey
): T[] {
  const start = rangeStart(range);
  if (!start) return entries;
  const from = start.getTime();
  if (range === 'lastmonth') {
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1).getTime();
    return entries.filter(e => {
      const t = e.at?.getTime() ?? 0;
      return t >= from && t < end;
    });
  }
  return entries.filter(e => (e.at?.getTime() ?? 0) >= from);
}

/* ------------------------------------------------------------------ */
/* Stats + alerts                                                      */
/* ------------------------------------------------------------------ */

export interface FleetCounts {
  all: number;
  available: number;
  onTrip: number;
  maintenance: number;
}

export interface TransporterAlert {
  key: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
}

export interface TransporterStats {
  totalLoads: number;
  activeOrders: number;
  runningTrips: number;
  earningsMonth: number;
  earningsTotal: number;
  receivedTotal: number;
  pendingTotal: number;
  fleet: FleetCounts;
  pendingBids: number;
  onTripPlates: string[];
  alerts: TransporterAlert[];
}

export function sumEarnings(entries: LedgerEntry[]): number {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

export function computeStats(snapshot: TransporterSnapshot): TransporterStats {
  const ledger = buildLedger(snapshot.orders, snapshot.trips);

  const activeOrders = snapshot.orders.filter(
    o => o.status !== 'completed' && o.status !== 'cancelled'
  );
  const runningTrips = activeOrders.filter(o => o.status === 'in-transit');
  const onTripPlates = Array.from(
    new Set(
      activeOrders.map(o => o.vehicleNumber).filter((v): v is string => !!v)
    )
  );

  const earningsMonth = sumEarnings(filterByRange(ledger, 'month'));
  const earningsTotal = sumEarnings(ledger);

  const tripFor = (o: Order) =>
    snapshot.trips.find(t => t.orderId === o.id) ?? null;
  const receivedTotal = snapshot.orders
    .filter(o => o.paymentStatus === 'paid')
    .reduce((s, o) => s + tripMargin(o, tripFor(o)), 0);
  const pendingTotal = snapshot.orders
    .filter(o => o.status !== 'cancelled' && o.paymentStatus !== 'paid')
    .reduce((s, o) => s + tripMargin(o, tripFor(o)), 0);

  const maintenance = snapshot.vehicles.filter(
    v => v.status === 'maintenance'
  ).length;
  const onTripOwned = onTripPlates.filter(p =>
    snapshot.vehicles.some(v => v.number === p && v.status !== 'maintenance')
  ).length;
  const fleet: FleetCounts = {
    all: snapshot.vehicles.length,
    onTrip: onTripOwned,
    maintenance,
    available: Math.max(0, snapshot.vehicles.length - maintenance - onTripOwned),
  };

  return {
    totalLoads: snapshot.orders.length,
    activeOrders: activeOrders.length,
    runningTrips: runningTrips.length,
    earningsMonth,
    earningsTotal,
    receivedTotal,
    pendingTotal,
    fleet,
    pendingBids: snapshot.bids.filter(b => b.status === 'pending').length,
    onTripPlates,
    alerts: buildAlerts(snapshot),
  };
}

function buildAlerts(snapshot: TransporterSnapshot): TransporterAlert[] {
  const alerts: TransporterAlert[] = [];
  const profile = snapshot.profile;

  if (profile?.documentsExpiry) {
    const exp = new Date(`${profile.documentsExpiry}T23:59:59`).getTime();
    if (!isNaN(exp)) {
      const days = Math.ceil((exp - Date.now()) / 86400000);
      if (days >= 0 && days <= 30) {
        alerts.push({
          key: 'licence-expiry',
          severity: days <= 7 ? 'danger' : 'warning',
          title: 'Trade License Expiring',
          message:
            days <= 7
              ? `Expires in ${days} day${days === 1 ? '' : 's'} · ${profile.documents}. Renew now to keep dispatching.`
              : `Expires in ${days} days · ${profile.documents}.`,
        });
      }
    }
  }

  const pendingBidCount = snapshot.bids.filter(b => b.status === 'pending').length;
  if (pendingBidCount > 0) {
    alerts.push({
      key: 'bids-pending',
      severity: 'info',
      title: 'Bids Awaiting Response',
      message: `${pendingBidCount} quotation${pendingBidCount > 1 ? 's' : ''} pending on the loads board.`,
    });
  }

  const maintenance = snapshot.vehicles.filter(
    v => v.status === 'maintenance'
  ).length;
  if (maintenance > 0) {
    alerts.push({
      key: 'fleet-maintenance',
      severity: 'info',
      title: 'Fleet Maintenance',
      message: `${maintenance} truck${maintenance > 1 ? 's' : ''} currently in the workshop.`,
    });
  }

  const driversMissingDocs = snapshot.drivers.filter(
    d => !snapshot.driverDocs.some(doc => doc.driverId === d.id)
  ).length;
  if (driversMissingDocs > 0) {
    alerts.push({
      key: 'driver-docs',
      severity: 'warning',
      title: 'Driver Documents',
      message: `${driversMissingDocs} driver${driversMissingDocs > 1 ? 's' : ''} without an uploaded license. Update documents for instant payments.`,
    });
  }

  return alerts;
}

/* ------------------------------------------------------------------ */
/* Bids & bookmarks                                                    */
/* ------------------------------------------------------------------ */

export interface BidInput {
  amount: number;
  trucks: number;
  etaDays?: number;
  message?: string;
}

export async function placeBid(
  user: User,
  load: Load,
  input: BidInput
): Promise<Bid> {
  const bid = await dataRepository.addBid({
    loadId: load.id,
    transporterId: user.transporterId,
    transporterName: user.name,
    amount: input.amount,
    truckType: load.truckType,
    trucks: input.trucks,
    etaDays: input.etaDays,
    message: input.message?.trim() || undefined,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  // Notify the load owner (customer) so the bid surfaces in their panel.
  await dataRepository.addNotification({
    userId: load.customerId ?? 'customer',
    userRole: 'customer',
    title: 'New Bid Received',
    message: `${user.name} quoted ${formatCurrency(input.amount)} for ${load.from} → ${load.to}. Review it under your load details.`,
    type: 'info',
    entityType: 'bid',
    entityId: bid.id,
    isRead: false,
    createdAt: new Date().toISOString(),
    action: 'view_load',
  });

  return bid;
}

export async function withdrawBid(bidId: string): Promise<void> {
  await dataRepository.updateBid(bidId, { status: 'withdrawn' });
}

/** My live (non-withdrawn) bid against a load, if any. */
export function bidForLoad(bids: Bid[], loadId: string): Bid | undefined {
  return bids.find(b => b.loadId === loadId && b.status !== 'withdrawn');
}

export function isBookmarked(
  profile: Transporter | null,
  loadId: string
): boolean {
  return !!profile?.bookmarkedLoadIds?.includes(loadId);
}

/** Toggle a load bookmark; resolves to the new bookmarked state. */
export async function toggleBookmark(
  user: User,
  profile: Transporter | null,
  loadId: string
): Promise<boolean> {
  const current = new Set(profile?.bookmarkedLoadIds ?? []);
  const nextState = !current.has(loadId);
  if (nextState) current.add(loadId);
  else current.delete(loadId);
  await dataRepository.updateTransporter(profile?.id ?? user.transporterId ?? '', {
    bookmarkedLoadIds: Array.from(current),
  });
  return nextState;
}

/* ------------------------------------------------------------------ */
/* Order workflow — shared engine with the Driver panel                 */
/* ------------------------------------------------------------------ */

export function nextStepFor(order: Order): DriverStepDef | null {
  const wf = effectiveWorkflowStatus(order);
  if (wf === 'Completed' || wf === 'Cancelled') return null;
  const idx = currentStepIndex(order);
  if (idx < 0) return DRIVER_STEPS[0];
  if (idx >= DRIVER_STEPS.length - 1) return DRIVER_STEPS[DRIVER_STEPS.length - 1];
  return DRIVER_STEPS[idx + 1];
}

/**
 * Delegates to driverService.advanceOrderStep so a transporter-side status
 * update writes exactly what Admin dashboard / Customer tracking /
 * Driver trip screens read (workflowStatus + statusHistory + trip mirror).
 */
export function advanceMyOrderStep(
  order: Order,
  step: DriverStepDef
): Promise<void> {
  return advanceOrderStep(order, step);
}


/** Assign one of my trucks + its driver to an order I fulfil. */
export async function assignTruckToOrder(
  user: User,
  order: Order,
  vehicleNumber: string,
  driverName: string
): Promise<void> {
  await dataRepository.updateOrder(order.id, {
    vehicleNumber,
    driverName,
    transporterId: user.transporterId,
    transporterName: user.name,
  });

  const trips = await dataRepository.getTrips();
  const existing = trips.find(t => t.orderId === order.id);
  const wf = effectiveWorkflowStatus(order);

  if (!existing) {
    await dataRepository.addTrip({
      customer: order.customer,
      driver: driverName,
      vehicle: vehicleNumber,
      pickup: order.pickup,
      delivery: order.delivery,
      // Derived from the order's workflow, never guessed from the coarse axis.
      status: TRIP_BY_WORKFLOW[wf],
      orderId: order.id,
      eta: order.eta,
      distanceKm: order.distanceKm,
      progressPct: order.progressPct,
      updatedAt: new Date().toISOString(),
      transporterId: user.transporterId,
      transporterName: user.name,
    });
  } else {
    await dataRepository.updateTrip(existing.id, {
      driver: driverName,
      vehicle: vehicleNumber,
      transporterId: user.transporterId,
      transporterName: user.name,
      updatedAt: new Date().toISOString(),
    });
  }
}

/* ------------------------------------------------------------------ */
/* Fleet & drivers                                                     */
/* ------------------------------------------------------------------ */

export interface VehicleInput {
  number: string;
  type: string;
  driver: string;
}

export function addFleetVehicle(
  user: User,
  input: VehicleInput & { status?: Vehicle['status'] }
): Promise<Vehicle> {
  return dataRepository.addVehicle({
    number: input.number.trim().toUpperCase(),
    type: input.type,
    driver: input.driver,
    status: input.status ?? 'available',
    transporterId: user.transporterId,
    transporterName: user.name,
  });
}

export function updateFleetVehicle(
  id: string,
  patch: Partial<Vehicle>
): Promise<void> {
  return dataRepository.updateVehicle(id, patch);
}

export function deleteFleetVehicle(id: string): Promise<void> {
  return dataRepository.deleteVehicle(id);
}

export function assignDriverToVehicle(
  vehicleId: string,
  driverName: string
): Promise<void> {
  return dataRepository.updateVehicle(vehicleId, { driver: driverName });
}

export interface DriverInput {
  name: string;
  phone: string;
  license: string;
}

export function addFleetDriver(
  user: User,
  input: DriverInput
): Promise<Driver> {
  return dataRepository.addDriver({
    name: input.name.trim(),
    phone: input.phone.trim(),
    license: input.license.trim(),
    status: 'active',
    transporterId: user.transporterId,
    transporterName: user.name,
  });
}

export function updateFleetDriver(
  id: string,
  patch: Partial<Driver>
): Promise<void> {
  return dataRepository.updateDriver(id, patch);
}

export type DriverState = 'On Trip' | 'Active' | 'Available' | 'Inactive';

export function driverOperationalStatus(
  driver: Driver,
  onTripNames: Set<string>
): { label: DriverState; tone: 'info' | 'success' | 'default' } {
  if (onTripNames.has(driver.name)) {
    return { label: 'On Trip', tone: 'info' };
  }
  if (driver.status === 'inactive') return { label: 'Inactive', tone: 'default' };
  if (driver.status === 'available') return { label: 'Available', tone: 'success' };
  return { label: 'Active', tone: 'success' };
}

/** Names of my drivers currently driving an in-transit order. */
export function onTripDriverNames(orders: Order[]): Set<string> {
  return new Set(
    orders
      .filter(o => o.status === 'in-transit')
      .map(o => o.driverName)
      .filter((n): n is string => !!n)
  );
}

/* ------------------------------------------------------------------ */
/* Recent activity                                                     */
/* ------------------------------------------------------------------ */

function parseDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

export function buildActivity(
  snapshot: TransporterSnapshot,
  limit = 8
): ActivityItem[] {
  const items: ActivityItem[] = [];

  snapshot.bids.forEach(b => {
    items.push({
      key: `bid-${b.id}`,
      icon: 'note',
      title: `Bid ${b.id} · Load ${b.loadId}`,
      subtitle:
        b.status === 'pending'
          ? `Quotation submitted — awaiting response`
          : `Quotation ${b.status}`,
      at: parseDate(b.createdAt),
      tone:
        b.status === 'accepted'
          ? 'success'
          : b.status === 'pending'
            ? 'info'
            : 'default',
    });
  });

  snapshot.orders.forEach(o => {
    const hist = o.statusHistory ?? [];
    const last = hist[hist.length - 1];
    if (!last) return;
    const wf = effectiveWorkflowStatus(o);
    items.push({
      key: `ord-${o.id}-${hist.length}`,
      icon:
        wf === 'Completed' || wf === 'Delivered'
          ? 'check-circle'
          : wf === 'In Transit'
            ? 'trips'
            : 'orders',
      title: `${o.id} · ${o.pickup} → ${o.delivery}`,
      subtitle: `${last.status}${o.vehicleNumber ? ` · ${o.vehicleNumber}` : ''}`,
      at: parseDate(last.at),
      tone: wf === 'Completed' ? 'success' : 'info',
    });
  });

  snapshot.driverDocs.forEach(doc => {
    items.push({
      key: `doc-${doc.id}`,
      icon: 'documents',
      title: 'Document uploaded',
      subtitle:
        snapshot.drivers.find(d => d.id === doc.driverId)?.name ?? doc.type,
      at: parseDate(doc.uploadedAt),
      tone: 'info',
    });
  });

  return items
    .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0))
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Compliance / documents centre                                       */
/* ------------------------------------------------------------------ */

export type ComplianceState = 'valid' | 'expiring' | 'expired' | 'pending';

export interface ComplianceItem {
  id: string;
  /** Document title shown on the card (e.g. "Trade License"). */
  name: string;
  /** Reference / document number where available. */
  reference?: string;
  /** Owner scope of the document. */
  scope: 'company' | 'vehicle' | 'driver';
  /** Plate number / driver name the document belongs to (scope != company). */
  owner?: string;
  /** ISO (YYYY-MM-DD) expiry date when known. */
  expiry?: string;
  state: ComplianceState;
  daysLeft: number | null;
  /** Records already uploaded against this item (fleet documents store). */
  files: { id: string; fileName: string; uploadedAt: string }[];
}

/** Expiry window (days) that flags a document as "Expiring Soon". */
export const EXPIRY_WARNING_DAYS = 30;

function complianceStateFor(
  expiry?: string
): { state: ComplianceState; daysLeft: number | null } {
  if (!expiry) return { state: 'pending', daysLeft: null };
  const ts = new Date(`${expiry}T23:59:59`).getTime();
  if (isNaN(ts)) return { state: 'pending', daysLeft: null };
  const days = Math.ceil((ts - Date.now()) / 86400000);
  if (days < 0) return { state: 'expired', daysLeft: days };
  if (days <= EXPIRY_WARNING_DAYS) return { state: 'expiring', daysLeft: days };
  return { state: 'valid', daysLeft: days };
}

/**
 * Derives the transporter's compliance position from REAL records:
 *  - Trade license from the transporter profile (documents + documentsExpiry)
 *  - Vehicle papers from the shared documents store (per fleet vehicle)
 *  - Driver papers from the driver-document store (per fleet driver)
 */
export function buildCompliance(
  snapshot: TransporterSnapshot,
  documents: Document[]
): ComplianceItem[] {
  const items: ComplianceItem[] = [];
  const profile = snapshot.profile;

  // 1. Company trade license (mandatory).
  const license = complianceStateFor(profile?.documentsExpiry);
  items.push({
    id: 'company-license',
    name: 'Trade License',
    reference: profile?.documents || undefined,
    scope: 'company',
    expiry: profile?.documentsExpiry,
    state: license.state,
    daysLeft: license.daysLeft,
    files: [],
  });

  // 2. Vehicle documents (registration / insurance) from the documents store.
  snapshot.vehicles.forEach(v => {
    const vehicleDocs = documents.filter(
      d => d.entityType === 'vehicle' && d.entityId === v.id
    );
    if (vehicleDocs.length === 0) {
      items.push({
        id: `vehicle-${v.id}`,
        name: `${v.number} · Registration`,
        scope: 'vehicle',
        owner: `${v.number} (${v.type})`,
        state: 'pending',
        daysLeft: null,
        files: [],
      });
      return;
    }
    vehicleDocs.forEach(doc => {
      items.push({
        id: `vehicle-${v.id}-${doc.id}`,
        name: `${v.number} · ${doc.type}`,
        scope: 'vehicle',
        owner: `${v.number} (${v.type})`,
        state: 'valid',
        daysLeft: null,
        files: [
          { id: doc.id, fileName: doc.fileName, uploadedAt: doc.uploadedAt },
        ],
      });
    });
  });

  // 3. Driver documents (license / ID) from the driver-document store.
  snapshot.drivers.forEach(d => {
    const driverDocs = snapshot.driverDocs.filter(doc => doc.driverId === d.id);
    const hasAny = driverDocs.length > 0;
    items.push({
      id: `driver-${d.id}`,
      name: `Driver License · ${d.name}`,
      scope: 'driver',
      owner: d.name,
      state: hasAny ? 'valid' : 'pending',
      daysLeft: null,
      files: driverDocs.map(doc => ({
        id: doc.id,
        fileName: doc.fileName ?? doc.type,
        uploadedAt: doc.uploadedAt,
      })),
    });
  });

  return items;
}

/**
 * Compliance summary used by the home card: the most urgent item first
 * (expired > expiring > pending > valid).
 */
export function complianceSummary(items: ComplianceItem[]): {
  total: number;
  expired: number;
  expiring: number;
  pending: number;
  headline: ComplianceItem | null;
} {
  const expired = items.filter(i => i.state === 'expired').length;
  const expiring = items.filter(i => i.state === 'expiring').length;
  const pending = items.filter(i => i.state === 'pending').length;
  const rank: Record<ComplianceState, number> = {
    expired: 0,
    expiring: 1,
    pending: 2,
    valid: 3,
  };
  const headline =
    [...items].sort((a, b) => rank[a.state] - rank[b.state])[0] ?? null;
  return { total: items.length, expired, expiring, pending, headline };
}

/** Renew / update the trade license expiry (persisted on the profile row). */
export async function renewTradeLicense(
  profile: Transporter,
  expiry: string
): Promise<void> {
  await dataRepository.updateTransporter(profile.id, { documentsExpiry: expiry });
}

/* ------------------------------------------------------------------ */
/* Notifications / alerts                                              */
/* ------------------------------------------------------------------ */

/**
 * Notifications addressed to this transporter (role broadcast or the
 * specific transporter id). Newest first.
 */
export async function loadTransporterNotifications(
  user: User
): Promise<Notification[]> {
  const all = await dataRepository.getNotifications();
  return all
    .filter(
      n =>
        n.userRole === 'transporter' &&
        (n.userId === 'transporter' || n.userId === user.transporterId || n.userId === user.id)
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function unreadNotificationCount(items: Notification[]): number {
  return items.filter(n => !n.isRead).length;
}

export async function markTransporterNotificationRead(
  id: string
): Promise<void> {
  await dataRepository.markNotificationAsRead(id);
}

export async function markAllTransporterNotificationsRead(
  items: Notification[]
): Promise<void> {
  await Promise.all(
    items.filter(n => !n.isRead).map(n => dataRepository.markNotificationAsRead(n.id))
  );
}

/* ------------------------------------------------------------------ */
/* Bid lifecycle: expiry + revision                                    */
/* ------------------------------------------------------------------ */

/**
 * Display status for a bid. Bids stored as `pending` whose load pickup date
 * has passed are surfaced as `expired` without rewriting the store record.
 */
export function deriveBidStatus(bid: Bid, load?: Load | null): Bid['status'] {
  if (bid.status !== 'pending' || !load) return bid.status;
  const reference = load.pickupDate || load.date;
  if (!reference) return bid.status;
  const ts = new Date(`${reference}T23:59:59`).getTime();
  if (!isNaN(ts) && ts < Date.now()) return 'expired';
  return bid.status;
}

/** Loads referenced by bids may not be on the shared board anymore. */
export function bidLoadOf(loads: Load[], loadId: string): Load | null {
  return loads.find(l => l.id === loadId) ?? null;
}

/**
 * Revise an existing quotation: the previous bid is marked `withdrawn`
 * and a fresh pending bid is submitted that references it.
 */
export async function reviseBid(
  user: User,
  previous: Bid,
  load: Load,
  input: BidInput
): Promise<Bid> {
  await dataRepository.updateBid(previous.id, { status: 'withdrawn' });
  const bid = await placeBid(user, load, input);
  await dataRepository.updateBid(bid.id, { revisesBidId: previous.id });
  return { ...bid, revisesBidId: previous.id };
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

export interface TransporterPaymentRow {
  id: string;
  /** Human label, e.g. "Advance — ORD-003". */
  title: string;
  orderId: string;
  customer: string;
  amount: number;
  /** Due / settled date (YYYY-MM-DD). */
  date: string;
  status: 'paid' | 'pending' | 'processing' | 'overdue';
  /** advance | final */
  kind: 'advance' | 'final';
  method?: string;
  receiptNo?: string;
}

const OVERDUE_DAYS = 14;

function daysSince(dateIso: string): number {
  const ts = new Date(`${dateIso}T00:00:00`).getTime();
  if (isNaN(ts)) return 0;
  return Math.floor((Date.now() - ts) / 86400000);
}

/**
 * Derives the transporter's payment board from real order records:
 *  - Advance (30%) becomes due when the order is confirmed/assigned.
 *  - Final balance becomes due once the delivery is confirmed.
 * Payment status mirrors `order.paymentStatus`; completed orders unpaid
 * for more than 14 days are flagged as overdue.
 */
export function buildTransporterPayments(
  orders: Order[],
  trips: Trip[]
): TransporterPaymentRow[] {
  const rows: TransporterPaymentRow[] = [];
  const tripFor = (o: Order) => trips.find(t => t.orderId === o.id) ?? null;

  orders
    .filter(o => o.status !== 'cancelled')
    .sort((a, b) => (b.orderDate ?? '').localeCompare(a.orderDate ?? ''))
    .forEach(o => {
      const total = orderAmount(o);
      if (total <= 0) return;
      const margin = tripMargin(o, tripFor(o));
      const wf = effectiveWorkflowStatus(o);
      const assigned = wf !== 'Order Created' && wf !== 'Cancelled';
      const delivered = wf === 'Delivered' || wf === 'Completed';
      const paid = o.paymentStatus === 'paid';
      const age = daysSince(o.orderDate);

      const advanceStatus: TransporterPaymentRow['status'] = paid
        ? 'paid'
        : assigned
          ? 'pending'
          : 'processing';
      const finalStatus: TransporterPaymentRow['status'] = paid
        ? 'paid'
        : delivered
          ? age > OVERDUE_DAYS
            ? 'overdue'
            : 'pending'
          : 'processing';

      if (assigned || paid) {
        rows.push({
          id: `${o.id}-advance`,
          title: `Advance · ${o.id}`,
          orderId: o.id,
          customer: o.customer,
          amount: Math.round(total * 0.3),
          date: o.orderDate,
          status: advanceStatus,
          kind: 'advance',
          method: paid ? 'Bank Transfer' : undefined,
          receiptNo: paid ? `RCP-${o.id.replace('ORD-', '')}-A` : undefined,
        });
      }
      if (delivered || paid) {
        rows.push({
          id: `${o.id}-final`,
          title: `Final Balance · ${o.id}`,
          orderId: o.id,
          customer: o.customer,
          amount: Math.round(margin * 0.7),
          date: (tripFor(o)?.completedAt ?? o.orderDate ?? '').slice(0, 10),
          status: finalStatus,
          kind: 'final',
          method: paid ? 'Bank Transfer' : undefined,
          receiptNo: paid ? `RCP-${o.id.replace('ORD-', '')}-F` : undefined,
        });
      }
    });

  return rows;
}

export function summarizePayments(rows: TransporterPaymentRow[]): {
  paid: number;
  pending: number;
  processing: number;
  overdue: number;
} {
  const sum = (s: TransporterPaymentRow['status']) =>
    rows.filter(r => r.status === s).reduce((acc, r) => acc + r.amount, 0);
  return {
    paid: sum('paid'),
    pending: sum('pending'),
    processing: sum('processing'),
    overdue: sum('overdue'),
  };
}

/* ------------------------------------------------------------------ */
/* Reverse loads                                                       */
/* ------------------------------------------------------------------ */

export interface ReverseLoadMatch {
  load: Load;
  /** The matched origin city (destination of one of my orders). */
  matchedCity: string;
  matchedOrderId: string;
}

/**
 * Reverse-load discovery: marketplace loads whose ORIGIN matches the
 * DESTINATION of one of my recent orders (delivered or in transit), so a
 * truck can pick up freight on the way back instead of running empty.
 */
export function findReverseLoads(
  loads: Load[],
  orders: Order[]
): ReverseLoadMatch[] {
  const destinations = new Map<string, string>(); // city -> orderId
  orders
    .filter(o => o.status === 'in-transit' || o.status === 'completed')
    .forEach(o => {
      const city = o.delivery.split(',')[0].trim().toLowerCase();
      if (city && !destinations.has(city)) destinations.set(city, o.id);
    });

  const matches: ReverseLoadMatch[] = [];
  loads.forEach(load => {
    if (load.status !== 'Available') return;
    const origin = load.from.split(',')[0].trim().toLowerCase();
    const orderId = destinations.get(origin);
    if (orderId) {
      matches.push({ load, matchedCity: load.from, matchedOrderId: orderId });
    }
  });
  return matches;
}

/* ------------------------------------------------------------------ */
/* Truck / driver operational states + assignment validation           */
/* ------------------------------------------------------------------ */

export type TruckState =
  | 'On Trip'
  | 'Assigned'
  | 'Available'
  | 'Maintenance'
  | 'Inactive';

export function truckOperationalState(
  vehicle: Vehicle,
  onTripPlates: Set<string>
): { label: TruckState; tone: 'success' | 'info' | 'warning' | 'default' } {
  if (vehicle.status === 'maintenance') return { label: 'Maintenance', tone: 'warning' };
  if (vehicle.status === 'inactive') return { label: 'Inactive', tone: 'default' };
  if (onTripPlates.has(vehicle.number)) return { label: 'On Trip', tone: 'info' };
  if (vehicle.driver && vehicle.driver.trim()) return { label: 'Assigned', tone: 'success' };
  return { label: 'Available', tone: 'success' };
}

/** Trucks eligible for a new assignment (not on a trip, not in workshop). */
export function assignableVehicles(
  vehicles: Vehicle[],
  onTripPlates: Set<string>
): Vehicle[] {
  return vehicles.filter(
    v =>
      v.status !== 'maintenance' &&
      v.status !== 'inactive' &&
      !onTripPlates.has(v.number)
  );
}

/** Drivers eligible for a new assignment (not driving, not inactive). */
export function assignableDrivers(
  drivers: Driver[],
  onTripNames: Set<string>
): Driver[] {
  return drivers.filter(
    d => d.status !== 'inactive' && !onTripNames.has(d.name)
  );
}

export interface AssignmentCheck {
  ok: boolean;
  error?: string;
}

/**
 * Validates a truck+driver pairing against active work before assignment:
 *  - the truck must not already be on another active trip;
 *  - the driver must not already be driving another active trip;
 *  - the truck must not be in maintenance.
 */
export function validateAssignment(
  vehicle: Vehicle,
  driver: Driver | null,
  orders: Order[],
  onTripPlates: Set<string>,
  onTripNames: Set<string>
): AssignmentCheck {
  if (vehicle.status === 'maintenance') {
    return {
      ok: false,
      error: `${vehicle.number} is in the workshop and cannot be assigned.`,
    };
  }
  if (onTripPlates.has(vehicle.number)) {
    const active = orders.find(
      o =>
        o.vehicleNumber === vehicle.number &&
        o.status !== 'completed' &&
        o.status !== 'cancelled'
    );
    return {
      ok: false,
      error: `${vehicle.number} is already on active trip ${active?.id ?? ''}. Reassign after delivery or pick another truck.`,
    };
  }
  if (driver && onTripNames.has(driver.name)) {
    const active = orders.find(
      o =>
        o.driverName === driver.name &&
        o.status !== 'completed' &&
        o.status !== 'cancelled'
    );
    return {
      ok: false,
      error: `${driver.name} is already driving ${active?.id ?? ''}. Pick an available driver.`,
    };
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export interface TransporterProfileUpdates {
  name?: string;
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  contact?: string;
}

/**
 * Persists profile edits to the shared transporters store, cascades a
 * business name change through bids/orders/trips/vehicles/drivers
 * (identity snapshots), and refreshes the cached auth session.
 */
export async function saveTransporterProfile(
  user: User,
  updates: TransporterProfileUpdates
): Promise<User> {
  const transporters = await dataRepository.getTransporters();
  const mine =
    transporters.find(t => t.id === user.transporterId) ??
    transporters.find(t => t.name === user.name) ??
    null;

  const oldName = mine?.name ?? user.name;
  const newName = updates.name?.trim();

  if (mine) {
    const patch: Partial<Transporter> = {};
    if (newName) patch.name = newName;
    if (updates.phone !== undefined) {
      patch.phone = updates.phone.trim();
      patch.contactPhone = updates.phone.trim();
    }
    if (updates.email !== undefined) patch.email = updates.email.trim();
    if (updates.city !== undefined) patch.city = updates.city.trim();
    if (updates.address !== undefined) patch.address = updates.address.trim();
    if (updates.contact !== undefined) patch.contact = updates.contact.trim();
    await dataRepository.updateTransporter(mine.id, patch);
  }

  // Cascade a renamed business across record snapshots.
  if (newName && newName !== oldName) {
    const [orders, trips, bids, vehicles, drivers] = await Promise.all([
      dataRepository.getOrders(),
      dataRepository.getTrips(),
      dataRepository.getBids(),
      dataRepository.getVehicles(),
      dataRepository.getDrivers(),
    ]);
    await Promise.all([
      ...orders
        .filter(o => o.transporterName === oldName)
        .map(o => dataRepository.updateOrder(o.id, { transporterName: newName })),
      ...trips
        .filter(t => t.transporterName === oldName)
        .map(t => dataRepository.updateTrip(t.id, { transporterName: newName })),
      ...bids
        .filter(b => b.transporterName === oldName)
        .map(b => dataRepository.updateBid(b.id, { transporterName: newName })),
      ...vehicles
        .filter(v => v.transporterName === oldName)
        .map(v => dataRepository.updateVehicle(v.id, { transporterName: newName })),
      ...drivers
        .filter(d => d.transporterName === oldName)
        .map(d => dataRepository.updateDriver(d.id, { transporterName: newName })),
    ]);
  }

  const refreshed: User = { ...user, name: newName || user.name };
  await storageService.saveUser(refreshed);
  return refreshed;
}


