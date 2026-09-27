import { dataRepository } from './dataRepository';
import { formatCurrency } from '../utils/currency';
import { Bid, Load, Order, Payment, Trip } from '../types/data';
import { User } from '../types/user';
import { effectiveWorkflowStatus, transition } from './orderTransition';
import { COARSE_BY_WORKFLOW } from '../constants/orderStatus';

/**
 * Customer panel domain service.
 *
 * Slices the shared local repository (AsyncStorage via dataRepository) down to
 * the records that belong to the logged-in customer, and derives the stats /
 * activity shown by the customer screens. No second storage system is created.
 */
export interface CustomerSnapshot {
  loads: Load[];
  orders: Order[];
  trips: Trip[];
  payments: Payment[];
}

interface CustomerScoped {
  customerId?: string;
  customerName?: string;
  customer?: string;
}

/** True when a record belongs to the logged-in customer (id or name snapshot). */
export function belongsToCustomer(user: User, record: CustomerScoped): boolean {
  if (record.customerId && user.customerId) {
    return record.customerId === user.customerId;
  }
  return record.customerName === user.name || record.customer === user.name;
}

export async function loadCustomerSnapshot(user: User): Promise<CustomerSnapshot> {
  const [loads, orders, trips, payments] = await Promise.all([
    dataRepository.getLoads(),
    dataRepository.getOrders(),
    dataRepository.getTrips(),
    dataRepository.getPayments(),
  ]);

  const scoped = <T extends CustomerScoped>(items: T[]): T[] =>
    items.filter(item => belongsToCustomer(user, item));

  return {
    loads: scoped(loads),
    orders: scoped(orders),
    trips: scoped(trips),
    payments: scoped(payments),
  };
}

/**
 * Fine-grained workflow label shown to the customer.
 *
 * Re-exported from the single canonical implementation in `orderTransition`
 * (audit Risk 9) — this used to be duplicated verbatim in two services, which
 * is how the customer and driver panels came to disagree about an order.
 */
export { effectiveWorkflowStatus } from './orderTransition';

export function isOngoingOrder(order: Order): boolean {
  return order.status !== 'completed' && order.status !== 'cancelled';
}

export interface CustomerStats {
  /** Open requests (submitted + assigned). */
  activeLoads: number;
  activeOrders: number;
  completedOrders: number;
  /** Outstanding amount across unpaid orders / pending invoices. */
  pendingPayments: number;
}

export function computeCustomerStats(snapshot: CustomerSnapshot): CustomerStats {
  const activeLoads = snapshot.loads.filter(
    l => l.status === 'Submitted' || l.status === 'Assigned'
  ).length;
  const ongoing = snapshot.orders.filter(isOngoingOrder);
  const completedOrders = snapshot.orders.filter(o => o.status === 'completed').length;

  const orderPendingTotal = snapshot.orders
    .filter(o => (o.paymentStatus ?? 'pending') === 'pending')
    .reduce((sum, o) => sum + o.amount, 0);

  const invoicePendingTotal = snapshot.payments
    .filter(p => p.status === 'pending')
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  return {
    activeLoads,
    activeOrders: ongoing.length,
    completedOrders,
    // Prefer explicit invoices when they exist, else derive from orders.
    pendingPayments: snapshot.payments.length > 0 ? invoicePendingTotal : orderPendingTotal,
  };
}

export interface CustomerActivityItem {
  key: string;
  kind: 'order' | 'load';
  title: string;
  subtitle: string;
  at: Date | null;
}

export function parseSafeDate(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function buildRecentActivity(
  snapshot: CustomerSnapshot,
  limit = 5
): CustomerActivityItem[] {
  const items: CustomerActivityItem[] = [];

  snapshot.orders.forEach(o => {
    const last = o.statusHistory?.[o.statusHistory.length - 1];
    items.push({
      key: `order-${o.id}`,
      kind: 'order',
      title: `${o.id} · ${o.pickup} → ${o.delivery}`,
      subtitle: effectiveWorkflowStatus(o),
      at: parseSafeDate(last?.at) ?? parseSafeDate(o.orderDate),
    });
  });

  snapshot.loads.forEach(l => {
    items.push({
      key: `load-${l.id}`,
      kind: 'load',
      title: `${l.id} · ${l.from} → ${l.to}`,
      subtitle: l.status === 'Submitted' ? 'Request submitted' : l.status,
      at: parseSafeDate(l.createdAt) ?? parseSafeDate(l.pickupDate),
    });
  });

  items.sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  return items.slice(0, limit);
}

/** The most relevant ongoing shipment for the dashboard highlight card. */
export function pickActiveShipment(orders: Order[]): Order | null {
  const rank = (o: Order): number =>
    o.status === 'in-transit' ? 2 : o.status === 'confirmed' ? 1 : 0;
  const ongoing = orders.filter(isOngoingOrder);
  ongoing.sort((a, b) => rank(b) - rank(a));
  return ongoing[0] ?? null;
}

export function findTripForOrder(trips: Trip[], order: Order): Trip | undefined {
  return trips.find(t => t.orderId === order.id);
}

/** Format an amount (string or number) as a thousands-grouped figure. */
export function formatAmount(value: string | number): string {
  const n = Number(value);
  if (isNaN(n)) return String(value);
  return n.toLocaleString('en-US');
}

/* ------------------------------------------------------------------ */
/* Bid review / marketplace award                                      */
/*                                                                     */
/* Completes the core marketplace loop: the transporter bids on the    */
/* board, the customer reviews and awards the load, and an Order is    */
/* created/updated in the SAME shared store the transporter/driver/    */
/* admin panels read — no duplicate data, no fake confirmation.        */
/* ------------------------------------------------------------------ */

/** Canonical timestamp for statusHistory entries ("YYYY-MM-DD HH:mm"). */
function formatStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** All non-withdrawn bids targeting loads owned by this customer, newest first. */
export function bidsForCustomerLoads(
  bids: Bid[],
  loads: Load[]
): { bid: Bid; load: Load | undefined }[] {
  const myLoadIds = new Set(loads.map(l => l.id));
  return bids
    .filter(b => myLoadIds.has(b.loadId) && b.status !== 'withdrawn')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(bid => ({ bid, load: loads.find(l => l.id === bid.loadId) }));
}

export interface AcceptBidResult {
  orderId: string;
  created: boolean;
}

/**
 * Award a load to the winning bid:
 *  1. bid → accepted, sibling bids → rejected
 *  2. load → Assigned with the awarded transporter stamped
 *  3. order created (or updated when already drafted) with the transporter,
 *     awarded amount and an "Order Created" history entry
 *  4. transporter + admin receive notifications
 */
export async function acceptBid(
  user: User,
  bid: Bid,
  loads: Load[]
): Promise<AcceptBidResult> {
  const load = loads.find(l => l.id === bid.loadId);
  if (!load) throw new Error('Load for this bid no longer exists.');

  const allBids = await dataRepository.getBids();
  const stamp = formatStamp();

  // 1. Winning bid accepted; competing pending bids rejected.
  await dataRepository.updateBid(bid.id, { status: 'accepted' });
  await Promise.all(
    allBids
      .filter(
        b => b.loadId === load.id && b.id !== bid.id && b.status === 'pending'
      )
      .map(b => dataRepository.updateBid(b.id, { status: 'rejected' }))
  );

  // 2. Load becomes assigned to the awarded transporter.
  await dataRepository.updateLoad(load.id, {
    status: 'Assigned',
    transporterId: bid.transporterId,
    transporterName: bid.transporterName,
  });

  // 3. Create or update the fulfilment order.
  const orders = await dataRepository.getOrders();
  const existing = orders.find(o => o.loadId === load.id);
  const historyEntry = { status: 'Order Created', at: stamp };
  let orderId: string;
  let created = false;

  if (existing) {
    orderId = existing.id;
    await dataRepository.updateOrder(existing.id, {
      amount: bid.amount,
      transporterId: bid.transporterId,
      transporterName: bid.transporterName,
    });
    // Derive `status` from the workflow instead of hand-picking it. Previously
    // this preserved a stale coarse value while forcing the fine axis to
    // 'Vehicle Assigned' (defect I9 — the fine axis could move backwards).
    await transition(
      { ...existing, amount: bid.amount },
      'Vehicle Assigned',
      { note: `Bid ${bid.id} accepted from ${bid.transporterName}`, mirrorTrip: false }
    );
  } else {
    created = true;
    const newOrder = await dataRepository.addOrder({
      customer: user.name,
      customerId: user.customerId,
      loadId: load.id,
      orderDate: stamp.slice(0, 10),
      pickup: load.from,
      delivery: load.to,
      cargo: load.cargo,
      quantity: load.weightTons
        ? `${load.weightTons} tons`
        : `${load.trucks} truck(s)`,
      amount: bid.amount,
      // `status` is the DERIVED projection of `workflowStatus` (Risk 9).
      status: COARSE_BY_WORKFLOW['Vehicle Assigned'],
      paymentStatus: 'pending',
      workflowStatus: 'Vehicle Assigned',
      transporterId: bid.transporterId,
      transporterName: bid.transporterName,
      statusHistory: [historyEntry],
    });
    orderId = newOrder.id;
  }

  // 4. Notify the awarded transporter and the platform admins.
  await Promise.all([
    dataRepository.addNotification({
      userId: bid.transporterId ?? 'transporter',
      userRole: 'transporter',
      title: 'Bid Accepted',
      message: `${user.name} accepted your ${bid.id} quotation for ${load.from} → ${load.to}. Order ${orderId} is yours — assign a truck and driver.`,
      type: 'success',
      entityType: 'order',
      entityId: orderId,
      isRead: false,
      createdAt: new Date().toISOString(),
      action: 'view_order',
    }),
    dataRepository.addNotification({
      userId: 'admin',
      userRole: 'admin',
      title: 'Bid Awarded',
      message: `${bid.transporterName} won load ${load.id} (${load.from} → ${load.to}) at ${formatCurrency(bid.amount)}.`,
      type: 'info',
      entityType: 'order',
      entityId: orderId,
      isRead: false,
      createdAt: new Date().toISOString(),
      action: 'view_order',
    }),
  ]);

  return { orderId, created };
}

/** Decline a quotation and let the losing transporter know. */
export async function rejectBid(user: User, bid: Bid): Promise<void> {
  await dataRepository.updateBid(bid.id, { status: 'rejected' });
  await dataRepository.addNotification({
    userId: bid.transporterId ?? 'transporter',
    userRole: 'transporter',
    title: 'Bid Rejected',
    message: `${user.name} declined your ${bid.id} quotation. Browse the load board for new opportunities.`,
    type: 'warning',
    entityType: 'bid',
    entityId: bid.id,
    isRead: false,
    createdAt: new Date().toISOString(),
    action: 'view_loads',
  });
}