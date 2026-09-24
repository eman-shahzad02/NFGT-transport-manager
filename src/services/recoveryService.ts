import { dataRepository } from './dataRepository';
import { RecoveryRequest, StatusEvent } from '../types/data';
import { User } from '../types/user';

export const RECOVERY_STATUS_FLOW = [
  'requested',
  'dispatched',
  'en_route',
  'arrived',
  'in_progress',
  'completed',
] as const;

export type RecoveryStatus = RecoveryRequest['status'];

export const RECOVERY_STATUS_LABELS: Record<RecoveryStatus, string> = {
  requested: 'Requested',
  dispatched: 'Dispatched',
  en_route: 'En route',
  arrived: 'Arrived',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const RECOVERY_ISSUE_LABELS: Record<RecoveryRequest['issueType'], string> = {
  breakdown: 'Breakdown',
  accident: 'Accident',
  flat_tyre: 'Flat tyre',
  battery: 'Battery',
  fuel: 'Fuel',
  lockout: 'Lockout',
  desert_recovery: 'Desert recovery',
  other: 'Other',
};

export const RECOVERY_TOW_LABELS: Record<RecoveryRequest['towType'], string> = {
  flatbed: 'Flatbed',
  wheel_lift: 'Wheel lift',
  rotator: 'Rotator',
  none_roadside_only: 'Roadside only',
};

export function recoveryStatusLabel(status: RecoveryStatus): string {
  return RECOVERY_STATUS_LABELS[status];
}

export function recoveryIssueLabel(issueType: RecoveryRequest['issueType']): string {
  return RECOVERY_ISSUE_LABELS[issueType];
}

export function recoveryTowLabel(towType: RecoveryRequest['towType']): string {
  return RECOVERY_TOW_LABELS[towType];
}

export function nextRecoveryStatus(status: RecoveryStatus): RecoveryStatus | undefined {
  if (status === 'cancelled' || status === 'completed') return undefined;
  const index = RECOVERY_STATUS_FLOW.indexOf(status as (typeof RECOVERY_STATUS_FLOW)[number]);
  return index >= 0 ? RECOVERY_STATUS_FLOW[index + 1] : undefined;
}

function recoveryTimestamp(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

/** Build the same kind of status patch as driverService.buildStepUpdate. */
export function advanceRecoveryStatus(
  request: RecoveryRequest,
  status: RecoveryStatus,
  note?: string
): Partial<RecoveryRequest> {
  const at = recoveryTimestamp();
  const event: StatusEvent = { status, at, ...(note ? { note } : {}) };
  const updates: Partial<RecoveryRequest> = {
    status,
    statusHistory: [...(request.statusHistory ?? []), event],
  };
  if (status === 'completed') updates.completedAt = at;
  return updates;
}

export interface CreateRecoveryRequestInput {
  issueType: RecoveryRequest['issueType'];
  towType: RecoveryRequest['towType'];
  vehicleMake?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  issueDescription?: string;
  location: { lat: number; lng: number; address?: string };
  destination?: { lat: number; lng: number; address?: string };
  photoUris?: string[];
  customerPhone?: string;
}

export async function createRequest(
  customer: User,
  input: CreateRecoveryRequestInput
): Promise<RecoveryRequest> {
  const customers = await dataRepository.getCustomers();
  const profile = customers.find(c => c.id === customer.customerId) ??
    customers.find(c => c.name === customer.name);
  const createdAt = new Date().toISOString();
  const request = await dataRepository.addRecoveryRequest({
    customerId: customer.customerId,
    customerName: customer.name,
    customerPhone: input.customerPhone ?? profile?.phone ?? '',
    vehicleMake: input.vehicleMake?.trim() || undefined,
    vehicleModel: input.vehicleModel?.trim() || undefined,
    vehiclePlate: input.vehiclePlate?.trim() || undefined,
    issueType: input.issueType,
    issueDescription: input.issueDescription?.trim() || undefined,
    towType: input.towType,
    location: input.location,
    destination: input.destination,
    photoUris: input.photoUris,
    status: 'requested',
    statusHistory: [{ status: 'requested', at: recoveryTimestamp() }],
    paymentStatus: 'pending',
    createdAt,
  });

  await dataRepository.addNotification({
    userId: 'admin',
    userRole: 'admin',
    title: 'New Car Recovery Request',
    message: `${request.id} · ${request.customerName} needs ${recoveryIssueLabel(request.issueType).toLowerCase()} recovery at ${request.location.address ?? 'the provided location'}.`,
    type: 'warning',
    entityType: 'recovery',
    entityId: request.id,
    isRead: false,
    createdAt,
  });


  return request;
}


export async function dispatchDriver(
  requestId: string,
  driverId: string,
  vehicleId: string
): Promise<RecoveryRequest> {
  const [requests, drivers, vehicles] = await Promise.all([
    dataRepository.getRecoveryRequests(),
    dataRepository.getDrivers(),
    dataRepository.getVehicles(),
  ]);
  const request = requests.find(r => r.id === requestId);
  const driver = drivers.find(d => d.id === driverId);
  const vehicle = vehicles.find(v => v.id === vehicleId);
  if (!request) throw new Error(`Recovery request ${requestId} was not found.`);
  if (!driver) throw new Error(`Driver ${driverId} was not found.`);
  if (!vehicle) throw new Error(`Vehicle ${vehicleId} was not found.`);

  const statusUpdates = advanceRecoveryStatus(request, 'dispatched');
  const updated: RecoveryRequest = {
    ...request,
    ...statusUpdates,
    status: 'dispatched',
    assignedDriverId: driver.id,
    assignedDriverName: driver.name,
    assignedVehicleId: vehicle.id,
  } as RecoveryRequest;
  await dataRepository.updateRecoveryRequest(requestId, {
    ...statusUpdates,
    status: 'dispatched',
    assignedDriverId: driver.id,
    assignedDriverName: driver.name,
    assignedVehicleId: vehicle.id,
  });

  await dataRepository.addNotification({
    userId: driver.id,
    userRole: 'driver',
    title: 'Car Recovery Job Assigned',
    message: `${request.id} · ${recoveryIssueLabel(request.issueType)} at ${request.location.address ?? 'the provided location'}.`,
    type: 'info',
    entityType: 'recovery',
    entityId: request.id,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  return updated;
}

export async function loadCustomerRecoveryRequests(user: User): Promise<RecoveryRequest[]> {
  const requests = await dataRepository.getRecoveryRequests();
  return requests
    .filter(request => {
      if (request.customerId && user.customerId) {
        return request.customerId === user.customerId;
      }
      return request.customerName === user.name;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadDriverRecoveryAssignments(user: User): Promise<RecoveryRequest[]> {
  const requests = await dataRepository.getRecoveryRequests();
  return requests
    .filter(request =>
      (!!user.driverId && request.assignedDriverId === user.driverId) ||
      request.assignedDriverName === user.name
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadAllRecoveryRequests(): Promise<RecoveryRequest[]> {
  const requests = await dataRepository.getRecoveryRequests();
  return requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
