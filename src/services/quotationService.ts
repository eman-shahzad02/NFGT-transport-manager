import { dataRepository } from './dataRepository';
import { Order, Quotation, RFQLineItem, StatusEvent } from '../types/data';
import { User } from '../types/user';
import { LOCALE } from '../constants/locale';
import { COARSE_BY_WORKFLOW } from '../constants/orderStatus';
import { formatCurrency } from '../utils/currency';

/**
 * Quotation / RFQ domain service (bespoke project logistics module).
 *
 * Covers the work that is NOT tied to a marketplace Load: project logistics,
 * heavy lifting, relocation and ad-hoc freight. The customer raises the
 * request, operations prices it with line items, the customer accepts or
 * rejects, and an accepted quote is converted into a regular Order so the
 * existing fulfilment / invoicing flow picks it up unchanged.
 *
 * Like recoveryService / equipmentService, every read and write goes through
 * the shared AsyncStorage repository — no second storage system.
 */

export const QUOTATION_STATUS_FLOW = [
  'submitted',
  'under_review',
  'quoted',
  'negotiating',
  'accepted',
  'rejected',
  'expired',
  'converted',
] as const;

export type QuotationStatus = Quotation['status'];
export type QuotationServiceType = Quotation['serviceType'];

/** Statuses that mean operations has taken the request in hand. */
export const REVIEWING_STATUSES: QuotationStatus[] = ['submitted', 'under_review'];

/** Statuses a revision can be raised from (responded, expired or negotiating). */
export const REVISABLE_STATUSES: QuotationStatus[] = [
  'negotiating',
  'accepted',
  'rejected',
  'expired',
];

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  quoted: 'Quoted',
  negotiating: 'Negotiating',
  accepted: 'Accepted',
  rejected: 'Rejected',
  expired: 'Expired',
  converted: 'Converted',
};

export const QUOTATION_SERVICE_LABELS: Record<QuotationServiceType, string> = {
  project_logistics: 'Project logistics',
  heavy_lifting: 'Heavy lifting',
  relocation: 'Site relocation',
  freight: 'Freight',
  other: 'Other',
};

/** Default number of days an issued quote stays valid. */
export const QUOTE_VALIDITY_DAYS = 14;

export function quotationStatusLabel(status: QuotationStatus): string {
  return QUOTATION_STATUS_LABELS[status];
}

export function quotationServiceLabel(serviceType: QuotationServiceType): string {
  return QUOTATION_SERVICE_LABELS[serviceType];
}

function quotationTimestamp(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

function lineItemId(): string {
  return `LI-${Date.now().toString(36).toUpperCase()}`;
}

/** ISO date (YYYY-MM-DD) `days` from now, used as the default quote validity. */
export function defaultValidUntil(days: number = QUOTE_VALIDITY_DAYS): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}


/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

/**
 * VAT rate for quotations.
 *
 * The ONE tax source in the app is `CompanySettings.taxPercent` — the
 * persisted, admin-editable rate the settings / invoicing flow already owns
 * (admin/Invoices.tsx and admin/OrderDetails.tsx both read the company
 * settings singleton). `LOCALE.vatPercent` is only the seed default that
 * `dataRepository.getCompanySettings()` falls back to, so it is used here
 * purely as a last-resort fallback and never as a competing constant.
 */
export async function quotationVatPercent(): Promise<number> {
  const settings = await dataRepository.getCompanySettings();
  const percent = Number(settings?.taxPercent);
  if (Number.isFinite(percent) && percent >= 0) return percent;
  return LOCALE.vatPercent;
}

/** quantity * rate, rounded to the nearest fils. */
export function lineItemAmount(item: Pick<RFQLineItem, 'quantity' | 'rate'>): number {
  const quantity = Number(item.quantity);
  const rate = Number(item.rate);
  if (!Number.isFinite(quantity) || !Number.isFinite(rate)) return 0;
  return Math.round(quantity * rate * 100) / 100;
}

export interface QuotationTotals {
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
}

/** Subtotal -> VAT -> total, using the shared company tax rate. */
export function quoteTotals(lineItems: RFQLineItem[], vatPercent: number): QuotationTotals {
  const subtotal =
    Math.round(lineItems.reduce((sum, item) => sum + lineItemAmount(item), 0) * 100) / 100;
  const vatAmount = Math.round(subtotal * (vatPercent / 100) * 100) / 100;
  return {
    subtotal,
    vatAmount,
    totalAmount: Math.round((subtotal + vatAmount) * 100) / 100,
  };
}

/** Drops blank rows, backfills ids and recomputes every amount. */
export function normalizeLineItems(items: Partial<RFQLineItem>[]): RFQLineItem[] {
  return items
    .filter(item => (item.description ?? '').trim().length > 0)
    .map(item => {
      const quantity = Number(item.quantity);
      const rate = Number(item.rate);
      const line: RFQLineItem = {
        id: item.id?.trim() || lineItemId(),
        description: (item.description ?? '').trim(),
        quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
        unit: item.unit?.trim() || 'lump sum',
        rate: Number.isFinite(rate) && rate > 0 ? rate : 0,
        amount: 0,
      };
      line.amount = lineItemAmount(line);
      return line;
    });
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export async function findQuotation(quotationId: string): Promise<Quotation | null> {
  const quotations = await dataRepository.getQuotations();
  return quotations.find(item => item.id === quotationId) ?? null;
}

export async function loadCustomerQuotations(user: User): Promise<Quotation[]> {
  const quotations = await dataRepository.getQuotations();
  return quotations
    .filter(quotation => {
      if (quotation.customerId && user.customerId) {
        return quotation.customerId === user.customerId;
      }
      return quotation.customerName === user.name;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function loadAllQuotations(): Promise<Quotation[]> {
  const quotations = await dataRepository.getQuotations();
  return quotations.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Display status for a quotation. A stored `quoted` record whose validity
 * date has passed is surfaced as `expired` without rewriting the store —
 * exactly how transporterService.deriveBidStatus treats stale pending bids.
 */
export function deriveExpiredStatus(quotation: Quotation): Quotation['status'] {
  if (quotation.status !== 'quoted' || !quotation.validUntil) return quotation.status;
  const ts = new Date(`${quotation.validUntil}T23:59:59`).getTime();
  if (!isNaN(ts) && ts < Date.now()) return 'expired';
  return quotation.status;
}

async function findOrThrow(quotationId: string): Promise<Quotation> {
  const quotation = await findQuotation(quotationId);
  if (!quotation) throw new Error(`Quotation ${quotationId} was not found.`);
  return quotation;
}

/* ------------------------------------------------------------------ */
/* Request lifecycle (customer)                                        */
/* ------------------------------------------------------------------ */

export interface SubmitRFQInput {
  serviceType: QuotationServiceType;
  scopeDescription: string;
  siteLocation?: string;
  requestedDate?: string;
  companyName?: string;
  attachmentUris?: string[];
  customerPhone?: string;
}

export async function submitRFQ(
  customer: User,
  input: SubmitRFQInput
): Promise<Quotation> {
  const customers = await dataRepository.getCustomers();
  const profile = customers.find(c => c.id === customer.customerId) ??
    customers.find(c => c.name === customer.name);
  const createdAt = new Date().toISOString();

  const quotation = await dataRepository.addQuotation({
    customerId: customer.customerId,
    customerName: profile?.name ?? customer.name,
    customerPhone: input.customerPhone?.trim() || profile?.phone || '',
    companyName: input.companyName?.trim() || undefined,
    serviceType: input.serviceType,
    scopeDescription: input.scopeDescription.trim(),
    siteLocation: input.siteLocation?.trim() || undefined,
    requestedDate: input.requestedDate || undefined,
    attachmentUris: input.attachmentUris,
    status: 'submitted',
    statusHistory: [{ status: 'submitted', at: quotationTimestamp() }],
    createdAt,
  });

  await dataRepository.addNotification({
    userId: 'admin',
    userRole: 'admin',
    title: 'New Quotation Request',
    message: `${quotation.id} · ${quotation.companyName ?? quotation.customerName} requested ${quotationServiceLabel(quotation.serviceType).toLowerCase()} support${quotation.siteLocation ? ` at ${quotation.siteLocation}` : ''}.`,
    type: 'info',
    entityType: 'quotation',
    entityId: quotation.id,
    isRead: false,
    createdAt,
  });

  return quotation;
}

/* ------------------------------------------------------------------ */
/* Quoting (operations)                                                */
/* ------------------------------------------------------------------ */

/** Operations has picked the request up and is pricing it. */
export async function startReview(quotationId: string): Promise<Quotation> {
  const quotation = await findOrThrow(quotationId);
  const event: StatusEvent = { status: 'under_review', at: quotationTimestamp() };
  const updates: Partial<Quotation> = {
    status: 'under_review',
    statusHistory: [...(quotation.statusHistory ?? []), event],
  };
  await dataRepository.updateQuotation(quotationId, updates);
  return { ...quotation, ...updates } as Quotation;
}

/** Price a request and send the quote to the customer. */
export async function sendQuote(
  quotationId: string,
  lineItems: Partial<RFQLineItem>[],
  validUntil: string,
  internalNotes?: string
): Promise<Quotation> {
  const quotation = await findOrThrow(quotationId);
  const normalized = normalizeLineItems(lineItems);
  if (normalized.length === 0) {
    throw new Error('Add at least one priced line item before sending the quote.');
  }
  const vatPercent = await quotationVatPercent();
  const { subtotal, vatAmount, totalAmount } = quoteTotals(normalized, vatPercent);
  const at = quotationTimestamp();
  const event: StatusEvent = { status: 'quoted', at };
  const updates: Partial<Quotation> = {
    status: 'quoted',
    statusHistory: [...(quotation.statusHistory ?? []), event],
    lineItems: normalized,
    subtotal,
    vatAmount,
    totalAmount,
    validUntil: validUntil || defaultValidUntil(),
    internalNotes: internalNotes?.trim() || quotation.internalNotes,
    quotedAt: new Date().toISOString(),
  };
  await dataRepository.updateQuotation(quotationId, updates);
  const issued = { ...quotation, ...updates } as Quotation;

  await dataRepository.addNotification({
    userId: quotation.customerId ?? 'customer',
    userRole: 'customer',
    title: 'Your Quotation Is Ready',
    message: `${quotation.id} · ${quotation.companyName ?? quotation.customerName}: ${formatCurrency(totalAmount)} for ${quotationServiceLabel(quotation.serviceType).toLowerCase()}, valid until ${updates.validUntil}.`,
    type: 'success',
    entityType: 'quotation',
    entityId: quotation.id,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  return issued;
}

/** Shared pricing step used when a quote is issued as a new record. */
async function issueQuoteAsRevision(
  base: Quotation,
  lineItems: Partial<RFQLineItem>[],
  validUntil: string,
  internalNotes?: string
): Promise<Quotation> {
  const normalized = normalizeLineItems(lineItems);
  if (normalized.length === 0) {
    throw new Error('Add at least one priced line item before revising the quote.');
  }
  const vatPercent = await quotationVatPercent();
  const { subtotal, vatAmount, totalAmount } = quoteTotals(normalized, vatPercent);
  const at = quotationTimestamp();

  const revision = await dataRepository.addQuotation({
    customerId: base.customerId,
    customerName: base.customerName,
    customerPhone: base.customerPhone,
    companyName: base.companyName,
    serviceType: base.serviceType,
    scopeDescription: base.scopeDescription,
    siteLocation: base.siteLocation,
    requestedDate: base.requestedDate,
    attachmentUris: base.attachmentUris,
    status: 'quoted',
    statusHistory: [
      { status: 'submitted', at },
      { status: 'quoted', at },
    ],
    lineItems: normalized,
    subtotal,
    vatAmount,
    totalAmount,
    validUntil: validUntil || defaultValidUntil(),
    internalNotes: internalNotes?.trim() || undefined,
    revisionOf: base.id,
    createdAt: new Date().toISOString(),
    quotedAt: new Date().toISOString(),
  });

  await dataRepository.addNotification({
    userId: base.customerId ?? 'customer',
    userRole: 'customer',
    title: 'Revised Quotation Ready',
    message: `${revision.id} · ${base.companyName ?? base.customerName}: revised ${formatCurrency(totalAmount)} for ${quotationServiceLabel(base.serviceType).toLowerCase()}, valid until ${revision.validUntil}.`,
    type: 'success',
    entityType: 'quotation',
    entityId: revision.id,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  return revision;
}

/**
 * Re-price an existing quote. Mirrors transporterService.reviseBid: the
 * previous record is retired in a terminal state (a bid becomes `withdrawn`;
 * a quotation has no withdrawn equivalent so it becomes `expired`) and a
 * fresh `quoted` record points back at it through `revisionOf`.
 */
export async function reviseQuote(
  previousQuotationId: string,
  lineItems: Partial<RFQLineItem>[],
  validUntil: string,
  internalNotes?: string
): Promise<Quotation> {
  const previous = await findOrThrow(previousQuotationId);
  const at = quotationTimestamp();

  // 1. The revision is issued first so the retired record can point at it.
  const revision = await issueQuoteAsRevision(previous, lineItems, validUntil, internalNotes);

  // 2. The previous quote is retired, mirroring the bid revision pattern.
  await dataRepository.updateQuotation(previous.id, {
    status: 'expired',
    statusHistory: [
      ...(previous.statusHistory ?? []),
      { status: 'expired', at, note: `Superseded by revision ${revision.id}` },
    ],
  });

  return revision;
}

/** Admin-only notes, saved without touching the pricing. */
export async function saveInternalNotes(
  quotationId: string,
  internalNotes: string
): Promise<Quotation> {
  const quotation = await findOrThrow(quotationId);
  const updates: Partial<Quotation> = { internalNotes: internalNotes.trim() || undefined };
  await dataRepository.updateQuotation(quotationId, updates);
  return { ...quotation, ...updates } as Quotation;
}

/* ------------------------------------------------------------------ */
/* Response (customer)                                                 */
/* ------------------------------------------------------------------ */

/** Customer decision on an issued quote. */
export async function respondToQuote(
  quotationId: string,
  accept: boolean,
  rejectionReason?: string
): Promise<Quotation> {
  const quotation = await findOrThrow(quotationId);
  const status = deriveExpiredStatus(quotation);
  if (status !== 'quoted' && status !== 'negotiating') {
    throw new Error(`Quotation ${quotationId} is not awaiting a customer response.`);
  }
  const nextStatus: QuotationStatus = accept ? 'accepted' : 'rejected';
  const at = quotationTimestamp();
  const event: StatusEvent = {
    status: nextStatus,
    at,
    ...(accept || !rejectionReason?.trim() ? {} : { note: rejectionReason.trim() }),
  };
  const updates: Partial<Quotation> = {
    status: nextStatus,
    respondedAt: new Date().toISOString(),
    statusHistory: [...(quotation.statusHistory ?? []), event],
    ...(accept ? {} : { rejectionReason: rejectionReason?.trim() || undefined }),
  };
  await dataRepository.updateQuotation(quotationId, updates);

  await dataRepository.addNotification({
    userId: 'admin',
    userRole: 'admin',
    title: accept ? 'Quotation Accepted' : 'Quotation Rejected',
    message: `${quotation.id} · ${quotation.companyName ?? quotation.customerName} ${accept ? `accepted the ${formatCurrency(quotation.totalAmount)} quote` : `rejected the quote${rejectionReason?.trim() ? `: ${rejectionReason.trim()}` : ''}`}.`,
    type: accept ? 'success' : 'warning',
    entityType: 'quotation',
    entityId: quotation.id,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  return { ...quotation, ...updates } as Quotation;
}

/* ------------------------------------------------------------------ */
/* Conversion (operations)                                              */
/* ------------------------------------------------------------------ */

export interface ConvertQuotationResult {
  quotation: Quotation;
  order: Order;
}

/**
 * Turn an accepted quotation into a real Order so it joins the normal
 * fulfilment and invoicing flow. Follows the same conventions as
 * customerService.acceptBid: one addOrder write, a workflowStatus seeded at
 * "Order Created", a statusHistory entry, and notifications.
 */
export async function convertToOrder(quotationId: string): Promise<ConvertQuotationResult> {
  const quotation = await findOrThrow(quotationId);
  if (quotation.status !== 'accepted') {
    throw new Error(`Quotation ${quotationId} must be accepted by the customer first.`);
  }

  const at = quotationTimestamp();
  const site = quotation.siteLocation?.trim() || 'Site location to be confirmed';
  const order = await dataRepository.addOrder({
    customer: quotation.customerName,
    customerId: quotation.customerId,
    orderDate: at.slice(0, 10),
    pickup: site,
    delivery: site,
    cargo: `${quotationServiceLabel(quotation.serviceType)} · ${
      quotation.companyName ?? quotation.customerName
    }`,
    quantity: `${quotation.lineItems?.length ?? 0} line item(s)`,
    amount: quotation.totalAmount ?? quotation.subtotal ?? 0,
    // `status` is the DERIVED projection of `workflowStatus` (Risk 9). This pair
    // used to be born contradictory: 'confirmed' alongside 'Order Created'.
    status: COARSE_BY_WORKFLOW['Order Created'],
    paymentStatus: 'pending',
    workflowStatus: 'Order Created',
    statusHistory: [{ status: 'Order Created', at, note: `Converted from ${quotation.id}` }],
  });

  const updates: Partial<Quotation> = {
    status: 'converted',
    convertedOrderId: order.id,
    statusHistory: [
      ...(quotation.statusHistory ?? []),
      { status: 'converted', at, note: `Order ${order.id} created` },
    ],
  };
  await dataRepository.updateQuotation(quotation.id, updates);

  await Promise.all([
    dataRepository.addNotification({
      userId: 'admin',
      userRole: 'admin',
      title: 'Quotation Converted to Order',
      message: `${quotation.id} · ${quotation.companyName ?? quotation.customerName} converted to ${order.id} at ${formatCurrency(quotation.totalAmount ?? 0)}.`,
      type: 'success',
      entityType: 'order',
      entityId: order.id,
      isRead: false,
      createdAt: new Date().toISOString(),
      action: 'view_order',
    }),
    dataRepository.addNotification({
      userId: quotation.customerId ?? 'customer',
      userRole: 'customer',
      title: 'Your Booking Is Confirmed',
      message: `${quotation.id} has been converted to order ${order.id}. Track the progress from your orders.`,
      type: 'success',
      entityType: 'order',
      entityId: order.id,
      isRead: false,
      createdAt: new Date().toISOString(),
    }),
  ]);

  return { quotation: { ...quotation, ...updates } as Quotation, order };
}

/* ------------------------------------------------------------------ */
/* Screen helpers                                                      */
/* ------------------------------------------------------------------ */

/** A quote can be issued when operations has not priced it yet. */
export function canSendQuote(quotation: Quotation): boolean {
  return REVIEWING_STATUSES.includes(deriveExpiredStatus(quotation));
}

/** A revision can be issued once the customer responded or the quote lapsed. */
export function canReviseQuote(quotation: Quotation): boolean {
  return REVISABLE_STATUSES.includes(deriveExpiredStatus(quotation));
}

/** Only an accepted quote becomes an order. */
export function canConvertToOrder(quotation: Quotation): boolean {
  return deriveExpiredStatus(quotation) === 'accepted' && !quotation.convertedOrderId;
}

