import { Alert, Linking, Platform, Share } from 'react-native';
import { COMPANY_SHORT_NAME } from '../constants/branding';
import { formatCurrency } from './currency';
import { EDDResult } from './eta';
import {
  EquipmentRental,
  Load,
  Order,
  Quotation,
  RecoveryRequest,
  Trip,
} from '../types/data';

/**
 * WhatsApp sharing.
 *
 * NFGT runs on WhatsApp rather than email for most of its customer and
 * partner conversations, so every record a customer might need to forward to
 * someone who does NOT have the app (a site contact, a family member, a
 * dispatcher) gets a one-tap share.
 *
 * Uses only core react-native APIs (`Linking`, `Share`) — no package.
 */

const WHATSAPP_APP_URL = 'whatsapp://send?text=';
/** wa.me is the only path that works in a browser; see `shareToWhatsApp`. */
const WHATSAPP_WEB_URL = 'https://wa.me/?text=';

export type ShareOutcome =
  /** Opened WhatsApp (native app, or wa.me in a browser). */
  | 'whatsapp'
  /** WhatsApp unavailable — handed off to the OS share sheet. */
  | 'system'
  /** Nothing worked; the user was told. */
  | 'failed';

/**
 * Share `text` on WhatsApp, degrading gracefully.
 *
 * Platform branches (each is forced by a real constraint, not preference):
 *
 * - **Web** goes straight to `https://wa.me/?text=…`. Two reasons it cannot
 *   share the native path: a browser cannot resolve the `whatsapp://` scheme,
 *   AND react-native-web's `Share` is a stub that always rejects —
 *   `Promise.reject(new Error('Share is not supported in this browser'))`.
 *   So on web the native fallback below would fail anyway.
 *
 * - **Native** tries `whatsapp://send?text=…` first, then the OS share sheet.
 *   It deliberately does NOT probe with `Linking.canOpenURL`: on Android 11+
 *   that returns false unless the scheme is declared in an `<queries>`
 *   manifest entry, which would report "not installed" on exactly the devices
 *   where WhatsApp most likely IS installed. `openURL` rejects on its own when
 *   nothing handles the scheme, so try/catch is both simpler and more accurate.
 */
export async function shareToWhatsApp(text: string): Promise<ShareOutcome> {
  const encoded = encodeURIComponent(text);

  if (Platform.OS === 'web') {
    try {
      await Linking.openURL(`${WHATSAPP_WEB_URL}${encoded}`);
      return 'whatsapp';
    } catch (error) {
      console.error('WhatsApp web share failed:', error);
      Alert.alert(
        'Share unavailable',
        'Could not open WhatsApp. Check your internet connection and try again.'
      );
      return 'failed';
    }
  }

  try {
    await Linking.openURL(`${WHATSAPP_APP_URL}${encoded}`);
    return 'whatsapp';
  } catch {
    // WhatsApp is not installed — fall through to the OS share sheet.
  }

  try {
    await Share.share({ message: text });
    return 'system';
  } catch (error) {
    console.error('Share failed:', error);
    Alert.alert(
      'Export Failed',
      'Sharing is not available on this device. Install WhatsApp to share directly.'
    );
    return 'failed';
  }
}
/* ------------------------------------------------------------------ */
/* Message templates                                                  */
/* ------------------------------------------------------------------ */

/**
 * One builder per shareable screen.
 *
 * These are pure functions over records the screen already holds — they
 * deliberately perform no I/O, so a screen never has to await anything just to
 * compose a message. Screens call `shareToWhatsApp(buildXText(record))`.
 */

/** Shared footer so every forwarded message is identifiable. */
const signature = (): string => `— ${COMPANY_SHORT_NAME} Transport`;

function lines(...parts: (string | false | null | undefined)[]): string {
  return parts.filter((p): p is string => !!p && p.trim().length > 0).join('\n');
}

/** Customer / transporter forwarding a live shipment summary. */
export function buildOrderShareText(
  order: Order,
  edd: EDDResult | null,
  trip?: Trip | null
): string {
  const status = order.workflowStatus ?? order.status;
  const progress = order.progressPct ?? trip?.progressPct;
  return lines(
    `NFGT Shipment ${order.id}`,
    `${order.pickup} → ${order.delivery}`,
    `Status: ${status}`,
    edd?.target ? `EDD: ${edd.display} (${edd.status})` : null,
    progress !== undefined ? `Progress: ${progress}%` : null,
    order.cargo ? `Cargo: ${order.cargo}` : null,
    order.driverName || order.vehicleNumber
      ? `Driver: ${order.driverName ?? '—'} · Truck: ${order.vehicleNumber ?? '—'}`
      : null,
    signature()
  );
}

/** Driver forwarding the job they are running right now. */
export function buildDriverTripShareText(
  order: Order,
  edd: EDDResult | null,
  customerName?: string,
  customerPhone?: string
): string {
  const status = order.workflowStatus ?? order.status;
  return lines(
    `NFGT Delivery ${order.id}`,
    `${order.pickup} → ${order.delivery}`,
    `Status: ${status}`,
    edd?.target ? `EDD: ${edd.display} (${edd.status})` : null,
    order.eta ? `Scheduled ETA: ${order.eta}` : null,
    customerName
      ? `Customer: ${customerName}${customerPhone ? ` · ${customerPhone}` : ''}`
      : null,
    signature()
  );
}

/** Transporter forwarding a marketplace load to a dispatcher / customer. */
export function buildLoadShareText(load: Load, customerName?: string): string {
  return lines(
    `NFGT Load ${load.id}`,
    `${load.from} → ${load.to}`,
    customerName ? `Customer: ${customerName}` : null,
    `${load.truckType} × ${load.trucks}`,
    load.cargo ? `Cargo: ${load.cargo}` : null,
    load.date ? `Pickup: ${load.date}` : load.pickupDate,
    `Budget: ${load.price}`,
    signature()
  );
}

/** Customer forwarding a car-recovery job status to their own contacts. */
export function buildRecoveryShareText(request: RecoveryRequest): string {
  return lines(
    `NFGT Car Recovery ${request.id}`,
    request.issueDescription ?? request.issueType,
    `Status: ${request.status.replace(/_/g, ' ')}`,
    request.assignedDriverName ? `Driver: ${request.assignedDriverName}` : null,
    request.location.address ? `Location: ${request.location.address}` : null,
    request.eta ? `ETA: ${request.eta}` : null,
    signature()
  );
}

/** Customer forwarding an equipment hire to a site contact. */
export function buildRentalShareText(rental: EquipmentRental): string {
  return lines(
    `NFGT Equipment Rental ${rental.id}`,
    `${rental.equipmentName}`,
    `Hire: ${rental.startDate} → ${rental.endDate}`,
    `Status: ${rental.status.replace(/_/g, ' ')}`,
    rental.deliveryLocation ? `Delivery: ${rental.deliveryLocation}` : null,
    rental.assignedOperatorName ? `Operator: ${rental.assignedOperatorName}` : null,
    rental.siteContactPhone ? `Site contact: ${rental.siteContactPhone}` : null,
    signature()
  );
}

/** Sharing a priced quotation with a client or decision maker. */
export function buildQuotationShareText(
  quotation: Quotation,
  serviceLabel: string
): string {
  const total = quotation.totalAmount ?? quotation.subtotal;
  return lines(
    `NFGT Quotation ${quotation.id}`,
    quotation.companyName ?? quotation.customerName,
    `Scope: ${serviceLabel}`,
    quotation.siteLocation ? `Site: ${quotation.siteLocation}` : null,
    total !== undefined ? `Total: ${formatCurrency(total)} (incl. VAT)` : null,
    quotation.validUntil ? `Valid until: ${quotation.validUntil}` : null,
    `Status: ${quotation.status.replace(/_/g, ' ')}`,
    signature()
  );
}