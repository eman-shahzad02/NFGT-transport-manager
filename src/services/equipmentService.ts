import { dataRepository } from './dataRepository';
import { Equipment, EquipmentRental, StatusEvent } from '../types/data';
import { User } from '../types/user';

export const RENTAL_STATUS_FLOW = [
  'requested',
  'confirmed',
  'delivered',
  'in_use',
  'returned',
] as const;

export type RentalStatus = EquipmentRental['status'];
export type EquipmentCategory = Equipment['category'];

export const RENTAL_STATUS_LABELS: Record<RentalStatus, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  delivered: 'Delivered',
  in_use: 'In use',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  crane: 'Crane',
  lowbed: 'Lowbed',
  trailer: 'Trailer',
  forklift: 'Forklift',
  flatbed: 'Flatbed',
  other: 'Other',
};

export function rentalStatusLabel(status: RentalStatus): string {
  return RENTAL_STATUS_LABELS[status];
}

export function equipmentCategoryLabel(category: EquipmentCategory): string {
  return EQUIPMENT_CATEGORY_LABELS[category];
}

export function nextRentalStatus(status: RentalStatus): RentalStatus | undefined {
  if (status === 'cancelled' || status === 'returned') return undefined;
  const index = RENTAL_STATUS_FLOW.indexOf(status as (typeof RENTAL_STATUS_FLOW)[number]);
  return index >= 0 ? RENTAL_STATUS_FLOW[index + 1] : undefined;
}

function rentalTimestamp(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

function rentalDay(value: string): number {
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed) ? NaN : parsed;
}

function rentalDurationDays(startDate: string, endDate: string): number {
  const start = rentalDay(startDate);
  const end = rentalDay(endDate);
  if (Number.isNaN(start) || Number.isNaN(end)) return 1;
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function monthlyDuration(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  const monthOffset = Math.max(0, end.getUTCDate() - start.getUTCDate());
  return Math.max(1, months + (monthOffset > 0 ? 1 : 0));
}

export function rentalRate(equipment: Equipment, billingPeriod: EquipmentRental['billingPeriod']): number {
  if (billingPeriod === 'weekly') return equipment.weeklyRate ?? equipment.dailyRate * 7;
  if (billingPeriod === 'monthly') {
    return equipment.monthlyRate ?? equipment.dailyRate * daysInMonth(new Date().getFullYear(), new Date().getMonth());
  }
  return equipment.dailyRate;
}

export function rentalDuration(startDate: string, endDate: string, billingPeriod: EquipmentRental['billingPeriod']): number {
  if (billingPeriod === 'weekly') return Math.ceil(rentalDurationDays(startDate, endDate) / 7);
  if (billingPeriod === 'monthly') return monthlyDuration(startDate, endDate);
  return rentalDurationDays(startDate, endDate);
}

export function calculateRentalTotal(
  rate: number,
  startDate: string,
  endDate: string,
  billingPeriod: EquipmentRental['billingPeriod']
): number {
  return Math.round(rate * rentalDuration(startDate, endDate, billingPeriod) * 100) / 100;
}

export async function listAvailableEquipment(category?: EquipmentCategory): Promise<Equipment[]> {
  const equipment = await dataRepository.getEquipment();
  return equipment
    .filter(item => item.status === 'available' && (!category || item.category === category))
    .sort((a, b) => a.name.localeCompare(b.name));
}


export async function checkAvailability(equipmentId: string, startDate: string, endDate: string): Promise<boolean> {
  const rentals = await dataRepository.getEquipmentRentals();
  const start = rentalDay(startDate);
  const end = rentalDay(endDate);
  return !rentals.some(rental => {
    if (rental.equipmentId !== equipmentId) return false;
    if (!['requested', 'confirmed', 'delivered', 'in_use'].includes(rental.status)) return false;
    const rentalStart = rentalDay(rental.startDate);
    const rentalEnd = rentalDay(rental.endDate);
    return rentalStart <= end && rentalEnd >= start;
  });
}

export interface CreateRentalRequestInput {
  startDate: string;
  endDate: string;
  billingPeriod: EquipmentRental['billingPeriod'];
  operatorIncluded: boolean;
  deliveryLocation?: string;
  siteContactPhone?: string;
  notes?: string;
}

export async function createRentalRequest(
  customer: User,
  equipmentId: string,
  input: CreateRentalRequestInput
): Promise<EquipmentRental> {
  const [equipmentList, customers] = await Promise.all([
    dataRepository.getEquipment(),
    dataRepository.getCustomers(),
  ]);
  const equipment = equipmentList.find(item => item.id === equipmentId);
  if (!equipment) throw new Error(`Equipment ${equipmentId} was not found.`);
  if (equipment.status !== 'available') throw new Error('This equipment is not available for rental.');

  const profile = customers.find(item => item.id === customer.customerId) ?? customers.find(item => item.name === customer.name);
  const rate = rentalRate(equipment, input.billingPeriod);
  const createdAt = new Date().toISOString();
  const rental = await dataRepository.addEquipmentRental({
    equipmentId: equipment.id,
    equipmentName: equipment.name,
    customerId: customer.customerId,
    customerName: customer.name,
    customerPhone: profile?.phone ?? '',
    startDate: input.startDate,
    endDate: input.endDate,
    billingPeriod: input.billingPeriod,
    rate,
    operatorIncluded: equipment.operatorRequired ? true : input.operatorIncluded,
    deliveryLocation: input.deliveryLocation,
    siteContactPhone: input.siteContactPhone,
    status: 'requested',
    statusHistory: [{ status: 'requested', at: rentalTimestamp() }],
    totalAmount: calculateRentalTotal(rate, input.startDate, input.endDate, input.billingPeriod),
    paymentStatus: 'pending',
    notes: input.notes,
    createdAt,
  });

  await dataRepository.addNotification({
    userId: 'admin',
    userRole: 'admin',
    title: 'New Equipment Rental Request',
    message: `${rental.id} · ${rental.customerName} requested ${rental.equipmentName} for ${rental.startDate} to ${rental.endDate}.`,
    type: 'info',
    entityType: 'equipmentRental',
    entityId: rental.id,
    isRead: false,
    createdAt,
  });
  return rental;
}

export async function confirmRental(rentalId: string, operatorId?: string): Promise<EquipmentRental> {
  const [rentals, equipmentList, drivers] = await Promise.all([
    dataRepository.getEquipmentRentals(),
    dataRepository.getEquipment(),
    dataRepository.getDrivers(),
  ]);
  const rental = rentals.find(item => item.id === rentalId);
  if (!rental) throw new Error(`Equipment rental ${rentalId} was not found.`);
  const equipment = equipmentList.find(item => item.id === rental.equipmentId);
  if (!equipment) throw new Error(`Equipment ${rental.equipmentId} was not found.`);
  const operator = operatorId ? drivers.find(item => item.id === operatorId) : undefined;
  if (operatorId && !operator) throw new Error(`Driver ${operatorId} was not found.`);

  const event: StatusEvent = { status: 'confirmed', at: rentalTimestamp() };
  const updates: Partial<EquipmentRental> = {
    status: 'confirmed',
    statusHistory: [...rental.statusHistory, event],
    ...(operator ? { assignedOperatorId: operator.id, assignedOperatorName: operator.name } : {}),
  };
  await dataRepository.updateEquipmentRental(rentalId, updates);
  await dataRepository.updateEquipment(equipment.id, { status: 'rented' });
  return { ...rental, ...updates } as EquipmentRental;
}

export async function advanceRentalStatus(
  rental: EquipmentRental,
  status: RentalStatus,
  note?: string
): Promise<EquipmentRental> {
  const at = rentalTimestamp();
  const event: StatusEvent = { status, at, ...(note ? { note } : {}) };
  const updates: Partial<EquipmentRental> = {
    status,
    statusHistory: [...rental.statusHistory, event],
    ...(status === 'returned' ? { completedAt: at } : {}),
  };
  await dataRepository.updateEquipmentRental(rental.id, updates);
  if (status === 'returned' || status === 'cancelled') {
    const equipment = await dataRepository.getEquipment();
    const current = equipment.find(item => item.id === rental.equipmentId);
    if (current?.status === 'rented') await dataRepository.updateEquipment(current.id, { status: 'available' });
  }
  return { ...rental, ...updates } as EquipmentRental;
}

export async function loadCustomerRentals(user: User): Promise<EquipmentRental[]> {
  const rentals = await dataRepository.getEquipmentRentals();
  return rentals
    .filter(rental => {
      if (rental.customerId && user.customerId) return rental.customerId === user.customerId;
      return rental.customerName === user.name;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadAllRentals(): Promise<EquipmentRental[]> {
  const rentals = await dataRepository.getEquipmentRentals();
  return rentals.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

