import { dataRepository } from './dataRepository';
import { quotationVatPercent } from './quotationService';
import { Invoice, InvoiceItem } from '../types/data';

/**
 * Invoice / VAT domain service (UAE tax invoicing).
 *
 * NFGT is a UAE (Abu Dhabi) VAT-registered supplier, so every invoice this app
 * issues must be a statutory document: a "Tax Invoice" carrying the seller
 * TRN, the buyer TRN when the customer is VAT registered, and a
 * subtotal → VAT → total breakdown in AED.
 *
 * Money model used here
 * ---------------------
 * The amount an admin types (and the agreed `Order.amount`) is the price the
 * CUSTOMER PAYS, i.e. VAT inclusive. This keeps every existing money flow
 * (invoice `amount`, payments, outstanding balances, order values) unchanged,
 * while `buildInvoiceTotals` back-computes the net-of-VAT breakdown so the
 * printed document adds up exactly:
 *
 *   subtotal + vatAmount = totalAmount  (≈ the agreed amount, ±1 fils)
 *
 * Like quotationService / recoveryService / equipmentService, every read and
 * write goes through the shared AsyncStorage repository.
 */

/* ------------------------------------------------------------------ */
/* VAT rate                                                            */
/* ------------------------------------------------------------------ */

function trimNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Human label for the VAT line, e.g. "VAT (5%)". */
export function vatRateLabel(vatPercent: number): string {
  return `VAT (${trimNumber(vatPercent)}%)`;
}

/**
 * The VAT rate applied to invoices.
 *
 * Delegates to `quotationService.quotationVatPercent()` so quotations and
 * invoices can never disagree: both read the ONE admin-editable rate,
 * `CompanySettings.taxPercent` (seeded from `LOCALE.vatPercent`).
 */
export async function invoiceVatPercent(): Promise<number> {
  return quotationVatPercent();
}

/* ------------------------------------------------------------------ */
/* Totals                                                             */
/* ------------------------------------------------------------------ */

/** A priced line whose `rate` is the VAT-INCLUSIVE unit price. */
export interface InvoiceLineInput {
  description: string;
  /** Defaults to 1. */
  quantity?: number;
  /** VAT-inclusive unit price. */
  rate: number;
}

export interface InvoiceTotalsInput {
  /** VAT-inclusive grand total. Used when no `lineItems` are supplied. */
  amount?: number;
  /** Priced lines whose `rate` is the VAT-inclusive unit price. */
  lineItems?: InvoiceLineInput[];
}

export interface InvoiceTotals {
  /** Net-of-VAT lines (empty when the invoice was priced as a lump sum). */
  items: InvoiceItem[];
  subtotal: number;
  vatPercent: number;
  vatAmount: number;
  /** subtotal + vatAmount — write this to `Invoice.amount`. */
  totalAmount: number;
}

/** Net amount of one line (rate/quantity are both VAT exclusive). */
export function invoiceLineAmount(item: Pick<InvoiceItem, 'quantity' | 'rate'>): number {
  const quantity = Number(item.quantity);
  const rate = Number(item.rate);
  if (!Number.isFinite(quantity) || !Number.isFinite(rate)) return 0;
  return round2(quantity * rate);
}

/**
 * Subtotal → VAT → total from VAT-inclusive input, using `vatPercent`.
 * Every figure is rounded to fils so the three values always add up.
 */
export function buildInvoiceTotals(
  input: InvoiceTotalsInput,
  vatPercent: number
): InvoiceTotals {
  const rate = Number.isFinite(vatPercent) && vatPercent >= 0 ? vatPercent : 0;
  const divisor = 1 + rate / 100;

  const lines = (input.lineItems ?? []).filter(
    (line) => (line.description ?? '').trim().length > 0 && Number.isFinite(Number(line.rate))
  );

  let subtotal: number;
  let items: InvoiceItem[] = [];

  if (lines.length > 0) {
    items = lines.map((line) => {
      const quantity = Number(line.quantity);
      const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
      const item: InvoiceItem = {
        description: line.description.trim(),
        quantity: safeQuantity,
        rate: round2(Number(line.rate) / divisor),
        amount: 0,
      };
      item.amount = invoiceLineAmount(item);
      return item;
    });
    subtotal = round2(items.reduce((sum, item) => sum + item.amount, 0));
  } else {
    const inclusive = Number(input.amount);
    subtotal = round2((Number.isFinite(inclusive) ? inclusive : 0) / divisor);
  }

  const vatAmount = round2(subtotal * (rate / 100));
  return {
    items,
    subtotal,
    vatPercent: rate,
    vatAmount,
    totalAmount: round2(subtotal + vatAmount),
  };
}

/* ------------------------------------------------------------------ */
/* Drafting an invoice                                                 */
/* ------------------------------------------------------------------ */

export interface TaxInvoiceDraftInput {
  orderId: string;
  customerId?: string;
  customerName: string;
  /** VAT-inclusive value being billed (order value or a manually entered amount). */
  amount?: number;
  /** Optional priced lines (VAT-inclusive rates); replaces the lump-sum amount. */
  lineItems?: InvoiceLineInput[];
  dueDate: string;
  /** Defaults to 'pending' — the status every existing creation path uses. */
  status?: Invoice['status'];
  /** Defaults to today (YYYY-MM-DD). */
  createdAt?: string;
  notes?: string;
}

/**
 * Builds a complete tax-invoice record (everything except the id) ready for
 * `dataRepository.addInvoice`:
 *
 *  - the VAT rate is read once and snapshotted onto the record,
 *  - the seller TRN comes from CompanySettings,
 *  - the buyer TRN is resolved from the customer record (id, then name),
 *  - `amount` stays the VAT-inclusive total so the existing payment /
 *    settlement flows keep working unchanged.
 */
export async function buildTaxInvoiceDraft(
  input: TaxInvoiceDraftInput
): Promise<Omit<Invoice, 'id'>> {
  const [settings, customers, vatPercent] = await Promise.all([
    dataRepository.getCompanySettings(),
    dataRepository.getCustomers(),
    invoiceVatPercent(),
  ]);

  const buyer = customers.find((customer) =>
    input.customerId
      ? customer.id === input.customerId
      : customer.name === input.customerName
  );

  const totals = buildInvoiceTotals(
    { amount: input.amount, lineItems: input.lineItems },
    vatPercent
  );

  const sellerTrn = (settings.trn ?? '').trim() || undefined;
  const buyerTrn = (buyer?.trn ?? '').trim() || undefined;

  return {
    orderId: input.orderId,
    customerId: input.customerId ?? buyer?.id ?? '',
    customerName: input.customerName,
    amount: totals.totalAmount,
    status: input.status ?? 'pending',
    dueDate: input.dueDate,
    createdAt: input.createdAt ?? new Date().toISOString().slice(0, 10),
    notes: input.notes,
    items: totals.items.length > 0 ? totals.items : undefined,
    sellerTrn,
    buyerTrn,
    subtotal: totals.subtotal,
    vatPercent: totals.vatPercent,
    vatAmount: totals.vatAmount,
    totalAmount: totals.totalAmount,
    // A VAT-registered supplier must always issue a "Tax Invoice".
    isTaxInvoice: Boolean(sellerTrn),
  };
}

/* ------------------------------------------------------------------ */
/* Reading an invoice                                                  */
/* ------------------------------------------------------------------ */

export interface InvoiceVatBreakdown {
  subtotal: number;
  vatPercent: number;
  vatAmount: number;
  totalAmount: number;
  sellerTrn?: string;
  buyerTrn?: string;
  isTaxInvoice: boolean;
}

/**
 * Legacy-safe VAT breakdown for ANY invoice.
 *
 * Invoices issued by this build carry their own snapshot. Records created
 * before it (or seeded earlier) only have `amount`, which is then treated as
 * the VAT-inclusive total and split using `defaultVatPercent`, so the printed
 * document still adds up to the amount the customer was billed.
 */
export function invoiceVatBreakdown(
  invoice: Invoice,
  defaultVatPercent: number
): InvoiceVatBreakdown {
  const total = round2(Number(invoice.amount) || 0);
  const storedRate = Number(invoice.vatPercent);
  const hasSnapshot =
    Number.isFinite(storedRate) &&
    Number.isFinite(Number(invoice.subtotal)) &&
    Number.isFinite(Number(invoice.vatAmount));

  if (hasSnapshot) {
    return {
      subtotal: round2(Number(invoice.subtotal)),
      vatPercent: storedRate,
      vatAmount: round2(Number(invoice.vatAmount)),
      totalAmount: round2(Number(invoice.totalAmount ?? total)),
      sellerTrn: invoice.sellerTrn,
      buyerTrn: invoice.buyerTrn,
      isTaxInvoice: invoice.isTaxInvoice ?? Boolean(invoice.sellerTrn),
    };
  }

  const rate =
    Number.isFinite(defaultVatPercent) && defaultVatPercent >= 0 ? defaultVatPercent : 0;
  const subtotal = round2(total / (1 + rate / 100));
  return {
    subtotal,
    vatPercent: rate,
    vatAmount: round2(total - subtotal),
    totalAmount: total,
    sellerTrn: invoice.sellerTrn,
    buyerTrn: invoice.buyerTrn,
    isTaxInvoice: invoice.isTaxInvoice ?? Boolean(invoice.sellerTrn),
  };
}

/** Document heading: "TAX INVOICE" for VAT-registered sellers, else "INVOICE". */
export function invoiceDocumentTitle(breakdown: InvoiceVatBreakdown): string {
  return breakdown.isTaxInvoice ? 'TAX INVOICE' : 'INVOICE';
}
