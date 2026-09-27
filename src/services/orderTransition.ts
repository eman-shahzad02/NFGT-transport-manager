import { dataRepository } from './dataRepository';
import { Order, OrderWorkflowStatus, Trip } from '../types/data';
import {
  ALLOWED_NEXT,
  COARSE_BY_WORKFLOW,
  TRIP_BY_WORKFLOW,
  canTransition,
  legacyToWorkflow,
  workflowProgressPct,
} from '../constants/orderStatus';

/**
 * Single owner of Order/Trip status transitions (audit Risk 9).
 *
 * BEFORE this module, `Order.status` (5 coarse values), `Order.workflowStatus`
 * (12 fine values) and `Trip.status` (4 values) were three independent fields
 * written directly by ~20 call sites, so they silently drifted apart.
 *
 * `workflowStatus` is now the single source of truth. `status` and `Trip.status`
 * are DERIVED projections (see COARSE_BY_WORKFLOW / TRIP_BY_WORKFLOW) and every
 * mutation goes through `transition()` below.
 */

/**
 * Fine-grained workflow label for an order, legacy-safe.
 *
 * This is the ONE canonical implementation — it used to be copy-pasted into
 * both `customerService` and `driverService`, which is how the two panels came
 * to disagree. Both services now re-export this function.
 */
export function effectiveWorkflowStatus(order: Order): OrderWorkflowStatus {
  if (order.workflowStatus) return order.workflowStatus;
  return legacyToWorkflow(order.status);
}

/** Local timestamp matching the format used across statusHistory entries. */
export function transitionTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export interface TransitionOptions {
  /** Free-text note appended to the history entry. */
  note?: string;
  /** Persisted as `cancelledReason` when transitioning to `'Cancelled'`. */
  cancelReason?: string;
  /**
   * Also update the linked Trip so `Trip.status` can never disagree with its
   * order. Defaults to true — set false only when a caller manages the trip
   * itself in the very same operation.
   */
  mirrorTrip?: boolean;
  /** Extra order fields merged into the same single write. */
  extraOrderPatch?: Partial<Order>;
  /** Extra trip fields merged into the mirrored trip write. */
  extraTripPatch?: Partial<Trip>;
  /** Timestamp for the history entry (defaults to now). */
  when?: Date;
}

/** Raised when a caller asks for a transition the flow does not allow. */
export class IllegalTransitionError extends Error {
  constructor(
    public readonly orderId: string,
    public readonly from: OrderWorkflowStatus,
    public readonly to: OrderWorkflowStatus
  ) {
    super(
      `Order ${orderId}: illegal status transition "${from}" -> "${to}". ` +
        `Allowed: ${(ALLOWED_NEXT[from] ?? []).join(', ') || 'none (terminal state)'}`
    );
    this.name = 'IllegalTransitionError';
  }
}

/**
 * Move an order (and optionally its trip) to `next`, deriving every dependent
 * field in ONE place.
 *
 * This is the ONLY sanctioned way for a screen or service to change an order's
 * status. It:
 *   (a) validates the move against ALLOWED_NEXT (v1 relaxed — see orderStatus.ts),
 *   (b) writes `workflowStatus` and DERIVES coarse `status` from it,
 *   (c) DERIVES `progressPct` from the same source,
 *   (d) appends one entry to `statusHistory`, and
 *   (e) mirrors `Trip.status` + `Trip.progressPct` onto the linked trip.
 */
export async function transition(
  order: Order,
  next: OrderWorkflowStatus,
  options: TransitionOptions = {}
): Promise<void> {
  const {
    note,
    cancelReason,
    mirrorTrip = true,
    extraOrderPatch,
    extraTripPatch,
    when = new Date(),
  } = options;

  const current = effectiveWorkflowStatus(order);
  if (!canTransition(current, next)) {
    throw new IllegalTransitionError(order.id, current, next);
  }

  const at = transitionTimestamp(when);
  const entry = note ? { status: next, at, note } : { status: next, at };

  const orderPatch: Partial<Order> = {
    workflowStatus: next,
    // (b) derived — never assigned independently by a caller
    status: COARSE_BY_WORKFLOW[next],
    // (c) derived from the same source
    progressPct: workflowProgressPct(next),
    // (d) history appended exactly once, here
    statusHistory: [...(order.statusHistory ?? []), entry],
    ...extraOrderPatch,
  };
  if (next === 'Cancelled' && cancelReason) {
    orderPatch.cancelledReason = cancelReason;
  }
  // Completion clears the ETA promise (preserves existing behaviour).
  if (next === 'Completed' || next === 'Cancelled') {
    orderPatch.eta = undefined;
  }

  await dataRepository.updateOrder(order.id, orderPatch);

  if (!mirrorTrip) return;

  const trips = await dataRepository.getTrips();
  const trip = trips.find(t => t.orderId === order.id);
  if (!trip) return;

  // (e) derived trip projection, same history entry and progress.
  await dataRepository.updateTrip(trip.id, {
    status: TRIP_BY_WORKFLOW[next],
    progressPct: orderPatch.progressPct,
    history: [...(trip.history ?? []), entry],
    updatedAt: when.toISOString(),
    ...extraTripPatch,
  });
}

/** Per-field tally returned by `repairOrderConsistency()`. */
export interface RepairResult {
  ordersScanned: number;
  workflowStatusFilled: number;
  statusCorrected: number;
  progressCorrected: number;
  tripsCorrected: number;
}

/**
 * One-time repair pass for records written before `transition()` existed
 * (audit Risk 9 findings I1–I9).
 *
 * Strictly DERIVED — it never invents a status. For every stored order it:
 *   1. materialises `workflowStatus` when missing (from the legacy coarse value
 *      via `legacyToWorkflow`), so the single source of truth always exists;
 *   2. rewrites `status` from `COARSE_BY_WORKFLOW[workflowStatus]`;
 *   3. rewrites `progressPct` from `workflowProgressPct(workflowStatus)`;
 *   4. repairs the linked `Trip.status` / `Trip.progressPct` the same way.
 *
 * Where an order is `cancelled` on the coarse axis but the fine axis disagrees
 * (defect I1 — the admin dispute path), the COARSE axis wins: cancellation is
 * the only legally irreversible state, so the fine axis is corrected to
 * `'Cancelled'` rather than resurrecting the order.
 *
 * Idempotent: a second run finds nothing to change.
 */
export async function repairOrderConsistency(): Promise<RepairResult> {
  const result: RepairResult = {
    ordersScanned: 0,
    workflowStatusFilled: 0,
    statusCorrected: 0,
    progressCorrected: 0,
    tripsCorrected: 0,
  };

  const orders = await dataRepository.getOrders();
  result.ordersScanned = orders.length;
  if (orders.length === 0) return result;

  const trips = await dataRepository.getTrips();
  const tripByOrderId = new Map(trips.map(t => [t.orderId, t]));

  for (const order of orders) {
    // 1. Cancellation wins over a stale fine-grained value (defect I1).
    const workflow: OrderWorkflowStatus =
      order.status === 'cancelled' ? 'Cancelled' : effectiveWorkflowStatus(order);

    const derivedStatus = COARSE_BY_WORKFLOW[workflow];
    const derivedProgress = workflowProgressPct(workflow);

    let changed = false;

    if (order.workflowStatus !== workflow) {
      if (!order.workflowStatus) result.workflowStatusFilled += 1;
      order.workflowStatus = workflow;
      changed = true;
    }
    if (order.status !== derivedStatus) {
      order.status = derivedStatus;
      result.statusCorrected += 1;
      changed = true;
    }
    if (order.progressPct !== derivedProgress) {
      order.progressPct = derivedProgress;
      result.progressCorrected += 1;
      changed = true;
    }

    if (changed) await dataRepository.updateOrder(order.id, order);

    // 4. Trip mirror (defect I4: a completed order whose trip stayed `in-transit`
    //    therefore never appeared in the driver/transporter earnings ledgers).
    const trip = tripByOrderId.get(order.id);
    if (trip) {
      const derivedTripStatus = TRIP_BY_WORKFLOW[workflow];
      if (trip.status !== derivedTripStatus || trip.progressPct !== derivedProgress) {
        await dataRepository.updateTrip(trip.id, {
          status: derivedTripStatus,
          progressPct: derivedProgress,
          updatedAt: new Date().toISOString(),
        });
        result.tripsCorrected += 1;
      }
    }
  }

  console.log(
    `[repairOrderConsistency] scanned ${result.ordersScanned} order(s): ` +
    `${result.statusCorrected} status, ${result.progressCorrected} progressPct, ` +
    `${result.workflowStatusFilled} workflowStatus filled, ${result.tripsCorrected} trip(s) repaired`
  );

  return result;
}

