// Data types matching the existing web application

import type { Language } from '../i18n';

/**
 * UAE statutory document types the platform tracks.
 *
 * The free-text `type` field on `Document` / `DriverDocument` is kept for
 * backward compatibility (it still carries the human label shown in the
 * existing screens); `docType` carries this union so requirements can be
 * matched against real uploaded documents.
 */
export type UAEDocumentType =
  | 'trade_license'
  | 'emirates_id'
  | 'mulkiya' // vehicle registration
  | 'driving_license'
  | 'insurance'
  | 'site_access_hse'
  | 'passport'
  | 'visa'
  | 'other';

export interface Vehicle {
  id: string;
  number: string;
  type: string;
  driver: string;
  status: 'active' | 'available' | 'maintenance' | 'inactive';
  /** --- optional transporter-panel extensions (backwards-compatible) --- */
  transporterId?: string;
  transporterName?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  license: string;
  status: 'active' | 'available' | 'inactive';
  /** --- optional driver-panel extensions (backwards-compatible) --- */
  /** Profile photo local uri (image picker). */
  photoUri?: string;
  /** Home base / address. */
  address?: string;
  /**
   * Legacy static average customer rating (1-5).
   *
   * Kept for backwards compatibility only: screens now read the computed
   * average from the ratings store via `dataRepository.getAverageRating()`
   * (see services/ratingService.ts). Nothing should write this field anymore.
   */
  rating?: number;
  /** --- optional transporter-panel extensions (backwards-compatible) --- */
  transporterId?: string;
  transporterName?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  status: 'active' | 'inactive';
  /** UAE Tax Registration Number for B2B buyers (printed on tax invoices). */
  trn?: string;
}

/** Quotation submitted by a transporter against a marketplace load. */
export interface Bid {
  id: string;
  /** Load this quotation targets (loads.id). */
  loadId: string;
  transporterId?: string;
  transporterName: string;
  /** Quoted price in the load's listed currency. */
  amount: number;
  truckType?: string;
  trucks?: number;
  /** Delivery lead time in days offered by the transporter. */
  etaDays?: number;
  message?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';
  /** When set, this bid supersedes the given earlier bid id (re-bid). */
  revisesBidId?: string;
  createdAt: string;
}

export interface Transporter {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  city: string;
  documents: string;
  status: 'active' | 'inactive';
  earnings?: number;
  /** --- optional transporter-panel extensions (backwards-compatible) --- */
  /** Trade license / documents expiry date (YYYY-MM-DD). Drives alert banners. */
  documentsExpiry?: string;
  /** Marketplace loads bookmarked by this transporter. */
  bookmarkedLoadIds?: string[];
  /** Owner variant chosen during onboarding ('fleet' | 'individual'). */
  ownerType?: 'fleet' | 'individual';
  /** Contact phone mirrored from profile editing. */
  contactPhone?: string;
  /** Business address mirrored from profile editing. */
  address?: string;
  /** UAE Tax Registration Number for B2B buyers (printed on tax invoices). */
  trn?: string;
  /**
   * Legacy static average customer rating (1-5).
   *
   * Kept for backwards compatibility only: screens now read the computed
   * average from the ratings store via `dataRepository.getAverageRating()`
   * (see services/ratingService.ts). Nothing should write this field anymore.
   */
  rating?: number;
}

/**
 * One star rating left on a COMPLETED order, for the driver and/or the
 * transporter that fulfilled it.
 *
 * Stored like every other entity in the shared AsyncStorage repository
 * (`ratings` key). This is Order-based delivery feedback only — the Car
 * Recovery, Equipment Rental and Quotation modules keep their own flows.
 */
export interface Rating {
  id: string; // RT-###
  /** The completed Order this rating is for. */
  orderId: string;
  raterRole: 'customer' | 'transporter' | 'admin';
  raterId?: string;
  raterName: string;
  ratedEntityType: 'driver' | 'transporter';
  ratedEntityId: string;
  ratedEntityName: string;
  /** 1-5 stars. */
  stars: number;
  comment?: string;
  createdAt: string;
}

/**
 * Optional workflow metadata attached to an order by the operations side.
 * Backwards-compatible: all fields are optional and legacy orders remain valid.
 */
export interface StatusEvent {
  status: string;
  at: string;
  note?: string;
}

/** Roadside recovery request shared by the customer, driver and admin panels. */
export interface RecoveryRequest {
  id: string; // RC-###
  customerId?: string;
  customerName: string;
  customerPhone: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  issueType:
    | 'breakdown'
    | 'accident'
    | 'flat_tyre'
    | 'battery'
    | 'fuel'
    | 'lockout'
    | 'desert_recovery'
    | 'other';
  issueDescription?: string;
  towType: 'flatbed' | 'wheel_lift' | 'rotator' | 'none_roadside_only';
  location: { lat: number; lng: number; address?: string };
  destination?: { lat: number; lng: number; address?: string }; // garage/drop-off
  photoUris?: string[];
  status:
    | 'requested'
    | 'dispatched'
    | 'en_route'
    | 'arrived'
    | 'in_progress'
    | 'completed'
    | 'cancelled';
  statusHistory: StatusEvent[];
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedVehicleId?: string;
  eta?: string;
  price?: number;
  paymentStatus?: 'pending' | 'paid';
  createdAt: string;
  completedAt?: string;
}
export interface Equipment {
  id: string; // EQ-###
  name: string;
  category: 'crane' | 'lowbed' | 'trailer' | 'forklift' | 'flatbed' | 'other';
  plateOrSerial?: string;
  capacity?: string;
  operatorRequired: boolean;
  status: 'available' | 'rented' | 'maintenance' | 'inactive';
  dailyRate: number;
  weeklyRate?: number;
  monthlyRate?: number;
  photoUris?: string[];
  notes?: string;
  createdAt: string;
}

export interface EquipmentRental {
  id: string; // ER-###
  equipmentId: string;
  equipmentName: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  startDate: string;
  endDate: string;
  billingPeriod: 'daily' | 'weekly' | 'monthly';
  rate: number;
  operatorIncluded: boolean;
  assignedOperatorId?: string;
  assignedOperatorName?: string;
  deliveryLocation?: string;
  siteContactPhone?: string;
  status: 'requested' | 'confirmed' | 'delivered' | 'in_use' | 'returned' | 'cancelled';
  statusHistory: StatusEvent[];
  totalAmount?: number;
  paymentStatus?: 'pending' | 'paid';
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

/** One priced row on an issued quotation. */
export interface RFQLineItem {
  id: string;
  description: string; // e.g. "50 Ton Crane - 3 days", "Manpower - 4 riggers"
  quantity: number;
  unit: string; // e.g. "day", "trip", "hour", "lump sum"
  rate: number;
  amount: number; // quantity * rate
}

/**
 * Bespoke enquiry (RFQ) for work that is NOT tied to a marketplace Load:
 * project logistics, heavy lifting, relocation and other ad-hoc jobs. The
 * customer submits the request, operations quotes it with line items, the
 * customer accepts or rejects, and an accepted quote can be converted into
 * a regular Order.
 */
export interface Quotation {
  id: string; // RFQ-###
  customerId?: string;
  customerName: string;
  customerPhone: string;
  companyName?: string; // for B2B project logistics clients
  serviceType:
    | 'project_logistics'
    | 'heavy_lifting'
    | 'relocation'
    | 'freight'
    | 'other';
  scopeDescription: string; // free text describing the job
  siteLocation?: string;
  requestedDate?: string; // ISO date, when the customer wants the work
  attachmentUris?: string[]; // photos/documents describing the job
  status:
    | 'submitted'
    | 'under_review'
    | 'quoted'
    | 'negotiating'
    | 'accepted'
    | 'rejected'
    | 'expired'
    | 'converted';
  statusHistory: StatusEvent[];
  lineItems?: RFQLineItem[]; // filled in by admin when quoting
  subtotal?: number;
  vatAmount?: number;
  totalAmount?: number;
  validUntil?: string; // ISO date - quote expiry
  revisionOf?: string; // id of the quotation this one revises
  internalNotes?: string; // admin-only notes
  rejectionReason?: string;
  convertedOrderId?: string; // set when accepted and turned into an Order
  createdAt: string;
  quotedAt?: string;
  respondedAt?: string;
}

export type QuotationStatus = Quotation['status'];

/** Full transport workflow statuses supported by the platform. */
export type OrderWorkflowStatus =
  | 'Order Created'
  | 'Vehicle Assigned'
  | 'Driver Assigned'
  | 'Loading Pending'
  | 'Loading'
  | 'Loaded'
  | 'In Transit'
  | 'At Destination'
  | 'Unloading'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export interface Load {
  id: string;
  from: string;
  to: string;
  date: string;
  price: string;
  minPrice: number;
  truckType: string;
  trucks: number;
  cargo: string;
  category: 'Domestic' | 'Cross Border';
  state: string;
  status: 'Available' | 'Submitted' | 'Assigned' | 'Completed' | 'Cancelled';
  /** --- optional customer-panel extensions (backwards-compatible) --- */
  /** Owning customer id (e.g. CU-001). */
  customerId?: string;
  /** Owning customer name snapshot. */
  customerName?: string;
  /** Transporter awarded via the marketplace (set when a bid is accepted). */
  transporterId?: string;
  transporterName?: string;
  /** Requested pickup date (YYYY-MM-DD). */
  pickupDate?: string;
  /** Cargo weight in tons. */
  weightTons?: number;
  /** Free-form handling notes from the customer. */
  notes?: string;
  /** ISO timestamp of creation. */
  createdAt?: string;
}

/**
 * A named, re-appliable set of marketplace filter criteria saved by a
 * transporter from the Load Board.
 *
 * Stored like every other entity in the shared AsyncStorage repository
 * (`savedLoadSearches` key). Scoped per transporter via `transporterId`, so two
 * transporters on the same device never see each other's searches.
 *
 * The shape deliberately mirrors the Load Board's own filter state rather than
 * referencing it, so a saved search stays readable after the filter UI changes.
 * Undefined / empty members mean "no constraint" for that facet — re-applying a
 * search never clears a facet the user did not save.
 */
export interface SavedLoadSearch {
  id: string; // SS-###
  /** Owning transporter. Empty string for a legacy row with no owner recorded. */
  transporterId: string;
  /** Short user-supplied label (e.g. "Mussafah box runs"). */
  name: string;
  /** CATEGORY_FILTERS key ('all' | 'Domestic' | 'Cross Border' | 'saved'). */
  category: string;
  /** CITY_FILTERS key ('all' or a city name). */
  city: string;
  /** Inclusive lower bound on Load.minPrice in AED; undefined = unbounded. */
  minPrice?: number;
  /** Inclusive upper bound on Load.minPrice in AED; undefined = unbounded. */
  maxPrice?: number;
  /** Exact truckType strings; empty = no truck-type constraint. */
  truckTypes: string[];
  /** Free-text From/To city fragments. */
  fromCity?: string;
  toCity?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  customer: string;
  orderDate: string;
  pickup: string;
  delivery: string;
  cargo: string;
  quantity: string;
  /**
   * Agreed order value as a NUMBER (matches `Bid.amount`, `Payment.amount`,
   * `Invoice.amount`). Never a formatted string and never a range — use
   * `formatCurrency()` for display. Records written before this field was
   * normalised may still hold a string; `dataRepository.migrateLegacyAmounts()`
   * converts them on startup.
   */
  amount: number;
  status: 'pending' | 'confirmed' | 'in-transit' | 'completed' | 'cancelled';
  /** --- optional customer-panel extensions (backwards-compatible) --- */
  customerId?: string;
  /** Originating load request id. */
  loadId?: string;
  driverName?: string;
  vehicleNumber?: string;
  /** Human readable ETA (e.g. "Tomorrow, 6:00 PM"). */
  eta?: string;
  distanceKm?: number;
  progressPct?: number;
  paymentStatus?: 'pending' | 'paid';
  /** Fine-grained workflow status shown to the customer. */
  workflowStatus?: OrderWorkflowStatus;
  /** Chronological status history for the tracking timeline. */
  statusHistory?: StatusEvent[];
  /** --- optional driver-panel extensions (backwards-compatible) --- */
  /** Driver-side job acknowledgement for assigned orders. */
  jobState?: 'pending' | 'accepted' | 'rejected';
  /** --- optional transporter-panel extensions (backwards-compatible) --- */
  /** Fulfilling transporter (fleet partner) for this order. */
  transporterId?: string;
  transporterName?: string;
  /** --- optional admin-panel extensions (backwards-compatible) --- */
  /** Driver entity id assigned via the admin order lifecycle (DR-001). */
  assignedDriverId?: string;
  /** Vehicle entity id assigned via the admin order lifecycle (VH-001). */
  assignedVehicleId?: string;
  /** Local uri of the uploaded proof-of-delivery image. */
  podUri?: string;
  /** ISO timestamp when the POD was captured. */
  podAt?: string;
  /** Invoice generated for this order (INV-0001). */
  invoiceId?: string;
  /** Reason captured when an order is cancelled. */
  cancelledReason?: string;
  /** Linked dispute id when the order is under dispute. */
  disputeId?: string;
}

/** GPS check-in captured by the driver at a trip waypoint. */
export interface TripCheckIn {
  id: string;
  type: 'pickup' | 'dropoff';
  /** Display timestamp (e.g. "2026-08-25 14:05"). */
  at: string;
  /** ISO timestamp of capture. */
  atIso?: string;
  coords?: { lat: number; lng: number };
  /** GPS horizontal accuracy in meters (when available). */
  accuracyM?: number;
  note?: string;
}

export interface Trip {
  id: string;
  customer: string;
  driver: string;
  vehicle: string;
  pickup: string;
  delivery: string;
  status: 'pending' | 'in-transit' | 'completed' | 'cancelled';
  /** --- optional extensions (backwards-compatible) --- */
  orderId?: string;
  eta?: string;
  distanceKm?: number;
  progressPct?: number;
  updatedAt?: string;
  history?: StatusEvent[];
  /** --- optional driver-panel extensions (backwards-compatible) --- */
  /** ISO timestamp when the driver started the trip. */
  startedAt?: string;
  /** ISO timestamp when delivery was confirmed. */
  completedAt?: string;
  /** Driver share of the order value, recorded at completion. */
  driverEarnings?: number;
  /** GPS check-ins logged along the route. */
  checkIns?: TripCheckIn[];
  /** --- optional transporter-panel extensions (backwards-compatible) --- */
  transporterId?: string;
  transporterName?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  status: 'pending' | 'approved' | 'rejected';
  /** --- optional driver-panel extensions (backwards-compatible) --- */
  /** Linked trip id, or undefined for general expenses. */
  tripId?: string;
  /** Driver id that recorded the expense. */
  recordedBy?: string;
  /** Snapshot of the recorder name at entry time. */
  recordedByName?: string;
}

/** Document uploaded by a driver (license, vehicle papers, ID...). */
export interface DriverDocument {
  id: string;
  driverId: string;
  /** Human label shown in the driver panel (e.g. 'Driving License'). */
  type: string;
  /** UAE statutory type used for requirement matching (see UAEDocumentType). */
  docType?: UAEDocumentType;
  /** Local file uri produced by the image picker. */
  uri: string;
  fileName?: string;
  sizeKb?: number;
  uploadedAt: string;
}

export interface Payment {
  id: string;
  customer: string;
  amount: number;
  date: string;
  status: 'pending' | 'paid' | 'failed';
  /** --- optional extensions (backwards-compatible) --- */
  orderId?: string;
  customerId?: string;
  transporterId?: string;
  paymentMethod?: string;
  notes?: string;
  /** Who receives this money: customers pay us, transporter/driver are paid out. */
  payeeType?: 'customer' | 'transporter' | 'driver';
  /** Entity id of the payee (CU-001 / TP-001 / DR-001). */
  payeeId?: string;
  /** Snapshot name of the payee at record time. */
  payeeName?: string;
  /** Human readable receipt reference (e.g. RCP-0001). */
  receiptNo?: string;
  /** Set when this payment refunds an earlier payment id. */
  refundOf?: string;
  /** --- optional admin-panel settlement extensions (backwards-compatible) --- */
  /** How the money moved (Cash / Bank Transfer / Cheque / Card / Online). */
  method?: string;
  /** Transaction / cheque reference supplied when settling. */
  reference?: string;
  /** Recorded by admin user id. */
  recordedBy?: string;
}

export interface Invoice {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  /** Grand total billed to the customer (VAT inclusive) in LOCALE.currencyCode. */
  amount: number;
  status: 'draft' | 'pending' | 'paid' | 'overdue';
  dueDate: string;
  createdAt: string;
  paidAt?: string;
  /** Tax-EXCLUSIVE line items (vatAmount is charged on top of `subtotal`). */
  items?: InvoiceItem[];
  notes?: string;
  /** --- UAE VAT / TRN extensions (backwards-compatible) --- */
  /**
   * Seller (our company) UAE Tax Registration Number, snapshotted from
   * CompanySettings.trn when the invoice was issued.
   */
  sellerTrn?: string;
  /** Buyer (customer) TRN, snapshotted from Customer.trn when known (B2B). */
  buyerTrn?: string;
  /** Net amount before VAT. */
  subtotal?: number;
  /**
   * VAT rate applied at issue time. Snapshotted so a later change in
   * CompanySettings.taxPercent can never rewrite an issued document.
   */
  vatPercent?: number;
  /** VAT charged on `subtotal`. */
  vatAmount?: number;
  /** `subtotal + vatAmount`; equals `amount` for invoices issued by this build. */
  totalAmount?: number;
  /** True when the seller is VAT registered → document is titled "Tax Invoice". */
  isTaxInvoice?: boolean;
}

/**
 * One priced line on an invoice. `rate`/`amount` are NET of VAT — the VAT is
 * calculated once on the invoice subtotal (see services/invoiceService.ts).
 */
export interface InvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface LedgerEntry {
  id: string;
  type: 'credit' | 'debit';
  description: string;
  amount: number;
  date: string;
  reference?: string;
  entityId?: string;
  entityType?: 'order' | 'payment' | 'expense' | 'invoice';
  balance?: number;
}

export interface Notification {
  id: string;
  userId: string;
  userRole: 'admin' | 'customer' | 'driver' | 'transporter';
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  createdAt: string;
  action?: string;
}

export interface AppSettings {
  /**
   * Active UI language. Derived from the canonical `SUPPORTED_LANGUAGES`
   * registry (src/i18n/languages.ts) — adding a language there widens this
   * union automatically, with no edit in this file.
   *
   * Values come from AsyncStorage, so they are validated with
   * `resolveLanguage()` on read; an unknown code falls back to English.
   */
  language: Language;
  theme: 'light' | 'dark';
  notifications: boolean;
  userId?: string;
  userRole?: string;
}

export interface Document {
  id: string;
  entityType: 'load' | 'order' | 'vehicle' | 'driver' | 'invoice' | 'customer' | 'transporter' | 'other';
  entityId: string;
  /** Human label shown in the admin panel (e.g. 'Vehicle Registration'). */
  type: string;
  /**
   * UAE statutory document type. `type` above stays the human label so legacy
   * records keep rendering; `docType` is what requirements and the expiry
   * dashboard match on.
   */
  docType?: UAEDocumentType;
  fileName: string;
  uri: string;
  sizeKb?: number;
  uploadedAt: string;
  uploadedBy?: string;
  /** --- optional admin-panel extensions (backwards-compatible) --- */
  /** Issue date (YYYY-MM-DD) when known. */
  issueDate?: string;
  /** Expiry date (YYYY-MM-DD). Drives expiring-soon / expired alerts. */
  expiryDate?: string;
  /** Verification workflow state; legacy documents default to pending. */
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  /** Admin user id that verified/rejected the document. */
  verifiedBy?: string;
  /** ISO timestamp of the verification decision. */
  verifiedAt?: string;
  /** Reason recorded when a document is rejected. */
  rejectionReason?: string;
  /** Free-form notes from the reviewer. */
  notes?: string;
}

/** Message appended to a complaint / ticket thread. */
export interface ComplaintMessage {
  id: string;
  author: string;
  authorRole: 'admin' | 'customer' | 'driver' | 'transporter';
  message: string;
  at: string;
}

/**
 * Support complaint / ticket / dispute. One record type covers all three
 * support categories so the admin panel can filter by `category`.
 */
export interface Complaint {
  id: string;
  /** Category shown in the Support module tabs. */
  category: 'complaint' | 'ticket' | 'dispute';
  /** Who raised it. */
  raisedByRole: 'admin' | 'customer' | 'driver' | 'transporter';
  raisedById?: string;
  raisedByName: string;
  /** Optional related entity (order, load, driver, transporter, payment...). */
  againstType?: 'order' | 'load' | 'driver' | 'transporter' | 'customer' | 'vehicle' | 'payment' | 'other';
  againstId?: string;
  againstName?: string;
  subject: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in-progress' | 'resolved' | 'closed' | 'rejected';
  /** Admin user id handling this case. */
  assignedTo?: string;
  assignedToName?: string;
  /** Final resolution note (required when resolving). */
  resolution?: string;
  /** ISO timestamp when the case was resolved. */
  resolvedAt?: string;
  messages?: ComplaintMessage[];
  statusHistory?: StatusEvent[];
  createdAt: string;
  updatedAt?: string;
}

/** Internal back-office user managed under Settings → Users & Permissions. */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'owner' | 'manager' | 'dispatcher' | 'accountant' | 'support';
  status: 'active' | 'inactive';
  /** Permission strings: 'module.action' (e.g. 'loads.edit') or '*' for full access. */
  permissions: string[];
  createdAt: string;
}

/** Company-wide operational settings persisted via the data repository. */
export interface CompanySettings {
  companyName: string;
  shortName: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
  /** UAE Tax Registration Number printed on every tax invoice. */
  trn?: string;
  /** Platform commission percentage applied to order value. */
  commissionPercent: number;
  /** VAT percentage applied on invoices and quotations (the ONE tax rate). */
  taxPercent: number;
  /** Minimum acceptable load price. */
  minLoadPrice: number;
  /** Default invoice payment terms in days. */
  paymentTermsDays: number;
  /** Marketplace toggles. */
  allowBids: boolean;
  bidWindowHours: number;
  loadExpiryDays: number;
  /** Order workflow toggles. */
  autoAssignTrips: boolean;
  requirePOD: boolean;
  /** Document requirements. */
  /**
   * UAE document types every driver must keep on file. Values come from the
   * UAEDocumentType union so they can be matched against real uploads
   * (see services/documentService.ts).
   */
  requiredDriverDocs: UAEDocumentType[];
  /** UAE document types every fleet vehicle must keep on file. */
  requiredVehicleDocs: UAEDocumentType[];
  /** Days before expiry when documents are flagged as expiring. */
  documentExpiryAlertDays: number;
  /** Notification preferences. */
  notifyNewLoad: boolean;
  notifyBidReceived: boolean;
  notifyPaymentReceived: boolean;
  notifyComplaintRaised: boolean;
}