import { Order, OrderWorkflowStatus, Trip } from '../types/data';

/**
 * Canonical transport workflow, in execution order.
 * The customer app renders progress against this sequence while the
 * admin/driver side advances the actual status.
 */
export const ORDER_STATUS_FLOW: readonly OrderWorkflowStatus[] = [
  'Order Created',
  'Vehicle Assigned',
  'Driver Assigned',
  'Loading Pending',
  'Loading',
  'Loaded',
  'In Transit',
  'At Destination',
  'Unloading',
  'Delivered',
  'Completed',
] as const;

/** Map legacy coarse order statuses onto the fine-grained workflow. */
export function legacyToWorkflow(
  status: 'pending' | 'confirmed' | 'in-transit' | 'completed' | 'cancelled'
): OrderWorkflowStatus | 'Cancelled' {
  switch (status) {
    case 'pending':
      return 'Order Created';
    case 'confirmed':
      return 'Vehicle Assigned';
    case 'in-transit':
      return 'In Transit';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

/** Index of a workflow status within the flow (-1 when unknown/cancelled). */
export function workflowIndex(status: string): number {
  return (ORDER_STATUS_FLOW as readonly string[]).indexOf(status);
}

/** Rough completion percentage for progress bars. */
export function workflowProgressPct(status: string): number {
  if (status === 'Cancelled') return 0;
  const idx = workflowIndex(status);
  if (idx < 0) return 0;
  return Math.round(((idx + 1) / ORDER_STATUS_FLOW.length) * 100);
}

/* ------------------------------------------------------------------ */
/* Derived projections (audit Risk 9)                                 */
/* ------------------------------------------------------------------ */
/*
 * `Order.workflowStatus` is the SINGLE SOURCE OF TRUTH. The coarse
 * `Order.status` and the third, independent `Trip.status` are DERIVED from it
 * and must never be written independently — use `transition()` in
 * services/orderTransition.ts, which applies the two tables below.
 */

/**
 * Fine workflow -> coarse `Order.status`.
 *
 * `'Delivered'` deliberately maps to `'in-transit'`, NOT `'completed'`: goods
 * have arrived but the order is not financially closed. Invoicing and payment
 * happen at `'Completed'`. This mirrors the real business distinction between
 * physical delivery and financial closure.
 */
export const COARSE_BY_WORKFLOW: Record<OrderWorkflowStatus, Order['status']> = {
  'Order Created': 'pending',
  'Vehicle Assigned': 'confirmed',
  'Driver Assigned': 'confirmed',
  'Loading Pending': 'confirmed',
  Loading: 'confirmed',
  Loaded: 'confirmed',
  'In Transit': 'in-transit',
  'At Destination': 'in-transit',
  Unloading: 'in-transit',
  Delivered: 'in-transit',
  Completed: 'completed',
  Cancelled: 'cancelled',
};

/**
 * Fine workflow -> coarse `Trip.status`, so a trip can never disagree with its
 * order (defect I4: a completed order left its trip `in-transit`, which then
 * vanished from the driver/transporter earnings ledgers).
 */
export const TRIP_BY_WORKFLOW: Record<OrderWorkflowStatus, Trip['status']> = {
  'Order Created': 'pending',
  'Vehicle Assigned': 'pending',
  'Driver Assigned': 'pending',
  'Loading Pending': 'pending',
  Loading: 'pending',
  Loaded: 'pending',
  'In Transit': 'in-transit',
  'At Destination': 'in-transit',
  Unloading: 'in-transit',
  Delivered: 'in-transit',
  Completed: 'completed',
  Cancelled: 'cancelled',
};

/**
 * Allowed successors for each workflow status.
 *
 * ── v1 RELAXED ────────────────────────────────────────────────────────────
 * This table is deliberately permissive. Records written by earlier builds are
 * already off-flow (audit Risk 9 findings I1–I9: orders stuck at `'pending'`
 * with a late `workflowStatus`, a `'cancelled'` order still showing
 * `'In Transit'`, orders born with contradictory pairs). Strict adjacency
 * validation would therefore reject legitimate admin/driver actions and strand
 * real data, so v1 allows: the linear next step, a forward skip, staying put,
 * and `'Cancelled'` from any non-terminal state.
 *
 * A FUTURE PASS should tighten this to `ORDER_STATUS_FLOW[idx + 1]` only, once
 * `repairOrderConsistency()` has been run against clean data.
 */
export const ALLOWED_NEXT: Record<OrderWorkflowStatus, OrderWorkflowStatus[]> =
  (() => {
    const linear: Record<OrderWorkflowStatus, OrderWorkflowStatus[]> = {
      'Order Created': ['Vehicle Assigned', 'Driver Assigned', 'Loading Pending', 'Loading', 'Loaded', 'In Transit'],
      'Vehicle Assigned': ['Driver Assigned', 'Loading Pending', 'Loading', 'Loaded', 'In Transit'],
      'Driver Assigned': ['Loading Pending', 'Loading', 'Loaded', 'In Transit'],
      'Loading Pending': ['Loading', 'Loaded', 'In Transit'],
      Loading: ['Loaded', 'In Transit'],
      Loaded: ['In Transit', 'At Destination'],
      'In Transit': ['At Destination', 'Unloading', 'Delivered'],
      'At Destination': ['Unloading', 'Delivered'],
      Unloading: ['Delivered'],
      Delivered: ['Completed'],
      Completed: [],
      Cancelled: [],
    } as Record<OrderWorkflowStatus, OrderWorkflowStatus[]>;

    const table = {} as Record<OrderWorkflowStatus, OrderWorkflowStatus[]>;
    for (const [from, nexts] of Object.entries(linear)) {
      // Stay-put is always allowed (idempotent re-assertion of current state).
      const set = new Set<OrderWorkflowStatus>([from as OrderWorkflowStatus, ...nexts]);
      // v1 relaxed: cancellation is legal from any non-terminal state.
      if (from !== 'Completed' && from !== 'Cancelled') set.add('Cancelled');
      table[from as OrderWorkflowStatus] = Array.from(set);
    }
    return table;
  })();

/** True when `next` is a legal successor of `current` under ALLOWED_NEXT. */
export function canTransition(
  current: OrderWorkflowStatus,
  next: OrderWorkflowStatus
): boolean {
  return (ALLOWED_NEXT[current] ?? []).includes(next);
}