import { OrderWorkflowStatus } from '../types/data';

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