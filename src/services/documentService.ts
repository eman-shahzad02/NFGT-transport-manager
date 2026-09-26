import { dataRepository } from './dataRepository';
import {
  Customer,
  Document,
  Driver,
  DriverDocument,
  Order,
  Transporter,
  UAEDocumentType,
  Vehicle,
} from '../types/data';

/**
 * UAE document / compliance domain service.
 *
 * NFGT must be able to prove that every driver, vehicle and the company itself
 * holds the statutory UAE papers (trade licence, Emirates ID, mulkiya,
 * driving licence, insurance, site access / HSE), and must warn before any of
 * them lapses.
 *
 * `Document.type` / `DriverDocument.type` are free-text human labels kept for
 * backwards compatibility, while the persisted `docType` field carries the
 * `UAEDocumentType` union. Everything in this module normalises legacy
 * free-text values into that union so requirements, uploads and the expiry
 * dashboard all speak the same language.
 */

/* ------------------------------------------------------------------ */
/* The union                                                           */
/* ------------------------------------------------------------------ */

export const UAE_DOCUMENT_TYPES: UAEDocumentType[] = [
  'trade_license',
  'emirates_id',
  'mulkiya',
  'driving_license',
  'insurance',
  'site_access_hse',
  'passport',
  'visa',
  'other',
];

/** Human labels used by every picker and list in the app. */
export const UAE_DOCUMENT_LABELS: Record<UAEDocumentType, string> = {
  trade_license: 'Trade License',
  emirates_id: 'Emirates ID',
  mulkiya: 'Mulkiya / Vehicle Registration',
  driving_license: 'Driving License',
  insurance: 'Insurance Policy',
  site_access_hse: 'Site Access / HSE Pass',
  passport: 'Passport',
  visa: 'Visa / Residency',
  other: 'Other',
};

export function uaeDocumentLabel(docType: UAEDocumentType): string {
  return UAE_DOCUMENT_LABELS[docType];
}

export function isUAEDocumentType(value: string): value is UAEDocumentType {
  return (UAE_DOCUMENT_TYPES as string[]).includes(value);
}

/**
 * Free-text values (legacy records, seeds and the older driver/admin screens)
 * mapped onto the union. Keys are lower-cased and whitespace-normalised.
 */
const DOCUMENT_TYPE_ALIASES: Record<string, UAEDocumentType> = {
  'trade license': 'trade_license',
  'trade licence': 'trade_license',
  'company registration': 'trade_license',
  'commercial license': 'trade_license',
  'emirates id': 'emirates_id',
  'emirates id / id card': 'emirates_id',
  'emirates id card': 'emirates_id',
  'id card': 'emirates_id',
  'vehicle registration': 'mulkiya',
  'registration card': 'mulkiya',
  mulkiya: 'mulkiya',
  'vehicle registration card': 'mulkiya',
  'driving license': 'driving_license',
  'driving licence': 'driving_license',
  'driver license': 'driving_license',
  insurance: 'insurance',
  'insurance papers': 'insurance',
  'insurance policy': 'insurance',
  'site access': 'site_access_hse',
  'hse pass': 'site_access_hse',
  'site access / hse': 'site_access_hse',
  'site access / hse pass': 'site_access_hse',
  passport: 'passport',
  visa: 'visa',
  'visa / residency': 'visa',
  residency: 'visa',
  'labour card': 'visa',
  other: 'other',
  contract: 'other',
  pod: 'other',
  'proof of delivery': 'other',
};

/** Normalises a stored type (union value OR legacy label) to the union. */
export function normalizeDocType(
  value?: string | null
): UAEDocumentType | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (isUAEDocumentType(trimmed)) return trimmed;
  return DOCUMENT_TYPE_ALIASES[trimmed.toLowerCase()];
}

/** Normalises a document record: prefers `docType`, falls back to `type`. */
export function resolveDocumentType(doc: {
  type?: string;
  docType?: string;
}): UAEDocumentType | undefined {
  return normalizeDocType(doc.docType) ?? normalizeDocType(doc.type);
}

/**
 * Parses the comma-separated requirement editor in Settings into union values.
 * Unknown entries are dropped instead of being stored as unusable free text.
 */
export function parseDocTypeList(text: string): UAEDocumentType[] {
  const parsed = text
    .split(',')
    .map((part) => normalizeDocType(part))
    .filter((value): value is UAEDocumentType => value !== undefined);
  return Array.from(new Set(parsed));
}

/** Renders stored requirement values back into the comma-separated editor. */
export function formatDocTypeList(values: readonly string[]): string {
  const labels = values
    .map((value) => normalizeDocType(value))
    .filter((value): value is UAEDocumentType => value !== undefined)
    .map((value) => UAE_DOCUMENT_LABELS[value]);
  return Array.from(new Set(labels)).join(', ');
}

/* ------------------------------------------------------------------ */
/* Expiry                                                              */
/* ------------------------------------------------------------------ */

export type DocumentExpiryState = 'expired' | 'expiring' | 'valid' | 'none';

export const DOCUMENT_EXPIRY_LABELS: Record<DocumentExpiryState, string> = {
  expired: 'Expired',
  expiring: 'Expiring soon',
  valid: 'Valid',
  none: 'No expiry recorded',
};

/** Order used everywhere documents are ranked (most urgent first). */
export const DOCUMENT_EXPIRY_RANK: Record<DocumentExpiryState, number> = {
  expired: 0,
  expiring: 1,
  valid: 2,
  none: 3,
};

/** Whole days from today until `expiryDate` (negative when already past). */
export function daysUntil(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const ts = new Date(`${expiryDate.slice(0, 10)}T23:59:59`).getTime();
  if (Number.isNaN(ts)) return null;
  return Math.ceil((ts - Date.now()) / 86_400_000);
}

/**
 * Expiry state of one document. `alertDays` comes from
 * `CompanySettings.documentExpiryAlertDays`, so the admin controls the window.
 */
export function documentExpiryState(
  expiryDate: string | undefined,
  alertDays: number
): DocumentExpiryState {
  const days = daysUntil(expiryDate);
  if (days === null) return 'none';
  if (days < 0) return 'expired';
  const window = Number.isFinite(alertDays) && alertDays >= 0 ? alertDays : 30;
  return days <= window ? 'expiring' : 'valid';
}

/** Human sentence for a row, e.g. "Expired 10 days ago" / "12 days remaining". */
export function expiryStateDetail(
  state: DocumentExpiryState,
  daysLeft: number | null
): string {
  if (state === 'none' || daysLeft === null) return 'No expiry date recorded';
  if (daysLeft < 0) {
    const days = Math.abs(daysLeft);
    return `Expired ${days} day${days === 1 ? '' : 's'} ago`;
  }
  if (daysLeft === 0) return 'Expires today';
  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining`;
}

/* ------------------------------------------------------------------ */
/* Expiry dashboard                                                    */
/* ------------------------------------------------------------------ */

export interface DocumentExpiryRow {
  id: string;
  /** Which store the record came from (fleet documents vs driver uploads). */
  source: 'document' | 'driverDocument';
  docType: UAEDocumentType;
  /** Human label, e.g. "Mulkiya / Vehicle Registration". */
  typeLabel: string;
  fileName: string;
  entityType: Document['entityType'];
  entityId: string;
  /** Name / plate of the owning entity ("AD-1024", "Ali Raza", "TP-001"). */
  entityName: string;
  expiryDate?: string;
  daysLeft: number | null;
  state: DocumentExpiryState;
  verificationStatus?: Document['verificationStatus'];
}

/** A required document type that has no matching upload on file. */
export interface RequiredDocGap {
  scope: 'driver' | 'vehicle';
  entityId: string;
  entityName: string;
  missing: UAEDocumentType[];
}

export interface DocumentExpiryDashboard {
  rows: DocumentExpiryRow[];
  counts: Record<DocumentExpiryState, number>;
  /** Window (days) used to flag "expiring soon" — from company settings. */
  alertDays: number;
  /** Drivers / vehicles missing a document the company requires. */
  gaps: RequiredDocGap[];
}

/**
 * Every document the platform tracks, resolved to a UAE document type with its
 * expiry state — fleet documents (admin store) plus files uploaded by drivers
 * through the driver panel.
 */
export async function loadDocumentExpiryDashboard(): Promise<DocumentExpiryDashboard> {
  const [
    documents,
    driverDocuments,
    vehicles,
    drivers,
    transporters,
    customers,
    orders,
    settings,
  ] = await Promise.all([
    dataRepository.getDocuments(),
    dataRepository.getDriverDocuments(),
    dataRepository.getVehicles(),
    dataRepository.getDrivers(),
    dataRepository.getTransporters(),
    dataRepository.getCustomers(),
    dataRepository.getOrders(),
    dataRepository.getCompanySettings(),
  ]);

  const alertDays = Number(settings.documentExpiryAlertDays) || 30;

  const vehicleNames = new Map<string, string>(
    vehicles.map((vehicle: Vehicle) => [vehicle.id, vehicle.number || vehicle.id])
  );
  const driverNames = new Map<string, string>(
    drivers.map((driver: Driver) => [driver.id, driver.name || driver.id])
  );
  const transporterNames = new Map<string, string>(
    transporters.map((item: Transporter) => [item.id, item.name || item.id])
  );
  const customerNames = new Map<string, string>(
    customers.map((item: Customer) => [item.id, item.name || item.id])
  );
  const orderNames = new Map<string, string>(
    orders.map((order: Order) => [order.id, `${order.id} · ${order.customer}`])
  );

  const nameFor = (entityType: Document['entityType'], entityId: string): string => {
    switch (entityType) {
      case 'vehicle':
        return vehicleNames.get(entityId) ?? entityId;
      case 'driver':
        return driverNames.get(entityId) ?? entityId;
      case 'transporter':
        return transporterNames.get(entityId) ?? entityId;
      case 'customer':
        return customerNames.get(entityId) ?? entityId;
      case 'order':
        return orderNames.get(entityId) ?? entityId;
      default:
        return entityId || 'Company';
    }
  };

  const rows: DocumentExpiryRow[] = documents.map((doc) => {
    const docType = resolveDocumentType(doc) ?? 'other';
    return {
      id: doc.id,
      source: 'document',
      docType,
      typeLabel: UAE_DOCUMENT_LABELS[docType],
      fileName: doc.fileName,
      entityType: doc.entityType,
      entityId: doc.entityId,
      entityName: nameFor(doc.entityType, doc.entityId),
      expiryDate: doc.expiryDate,
      daysLeft: daysUntil(doc.expiryDate),
      state: documentExpiryState(doc.expiryDate, alertDays),
      verificationStatus: doc.verificationStatus,
    };
  });

  driverDocuments.forEach((doc: DriverDocument) => {
    const docType = resolveDocumentType(doc) ?? 'other';
    rows.push({
      id: doc.id,
      source: 'driverDocument',
      docType,
      typeLabel: UAE_DOCUMENT_LABELS[docType],
      fileName: doc.fileName ?? doc.type,
      entityType: 'driver',
      entityId: doc.driverId,
      entityName: driverNames.get(doc.driverId) ?? doc.driverId,
      daysLeft: null,
      state: 'none',
    });
  });

  rows.sort(
    (a, b) =>
      DOCUMENT_EXPIRY_RANK[a.state] - DOCUMENT_EXPIRY_RANK[b.state] ||
      (a.daysLeft ?? Number.MAX_SAFE_INTEGER) - (b.daysLeft ?? Number.MAX_SAFE_INTEGER) ||
      a.typeLabel.localeCompare(b.typeLabel)
  );

  const counts: Record<DocumentExpiryState, number> = {
    expired: rows.filter((row) => row.state === 'expired').length,
    expiring: rows.filter((row) => row.state === 'expiring').length,
    valid: rows.filter((row) => row.state === 'valid').length,
    none: rows.filter((row) => row.state === 'none').length,
  };

  /** UAE document types actually on file for one driver / vehicle. */
  const uploadedTypes = (
    entityType: Document['entityType'],
    entityId: string
  ): Set<UAEDocumentType> => {
    const types = new Set<UAEDocumentType>();
    documents
      .filter((doc) => doc.entityType === entityType && doc.entityId === entityId)
      .forEach((doc) => {
        const type = resolveDocumentType(doc);
        if (type) types.add(type);
      });
    if (entityType === 'driver') {
      driverDocuments
        .filter((doc) => doc.driverId === entityId)
        .forEach((doc) => {
          const type = resolveDocumentType(doc);
          if (type) types.add(type);
        });
    }
    return types;
  };

  const gaps: RequiredDocGap[] = [];
  drivers.forEach((driver: Driver) => {
    const missing = (settings.requiredDriverDocs ?? []).filter(
      (type) => !uploadedTypes('driver', driver.id).has(type)
    );
    if (missing.length > 0) {
      gaps.push({
        scope: 'driver',
        entityId: driver.id,
        entityName: driver.name || driver.id,
        missing,
      });
    }
  });
  vehicles.forEach((vehicle: Vehicle) => {
    const missing = (settings.requiredVehicleDocs ?? []).filter(
      (type) => !uploadedTypes('vehicle', vehicle.id).has(type)
    );
    if (missing.length > 0) {
      gaps.push({
        scope: 'vehicle',
        entityId: vehicle.id,
        entityName: vehicle.number || vehicle.id,
        missing,
      });
    }
  });

  return { rows, counts, alertDays, gaps };
}
