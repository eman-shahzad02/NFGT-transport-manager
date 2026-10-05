import { NavigatorScreenParams } from '@react-navigation/native';

export type RootStackParamList = {
  Login: undefined;
  Admin: undefined;
  Customer: undefined;
  Driver: undefined;
  Transporter: undefined;
};

/** Filter params accepted by the admin Loads list. */
export interface AdminLoadsParams {
  status?: string;
  category?: string;
  date?: 'today' | 'upcoming';
}

/** Filter params accepted by the admin Orders list. */
export interface AdminOrdersParams {
  status?: string;
}

/** Filter params accepted by the admin Trips list. */
export interface AdminTripsParams {
  status?: string;
}

/** Tab params for the admin Finance module. */
export type FinanceTab =
  | 'overview'
  | 'customer'
  | 'transporter'
  | 'driver'
  | 'invoices'
  | 'expenses'
  | 'receipts';

/** Tab params for the admin Support module. */
export type SupportTab = 'complaints' | 'tickets' | 'disputes' | 'help';

/** Stack living inside the Admin "Fleet" tab. */
export type AdminFleetParamList = {
  Fleet: undefined;
  Drivers: undefined;
  Vehicles: undefined;
  Transporters: undefined;
  Trips: AdminTripsParams | undefined;
};

/**
 * Shared Language selector route, pushed from every panel so Admin,
 * Customer, Driver and Transporter can all change the app language.
 * Rendered by `screens/settings/LanguageScreen`.
 */
export type LanguageRoute = { Language: undefined };

/** Stack living inside the Admin "More" tab (administrative utilities). */
export type AdminMoreParamList = {
  More: undefined;
  Language: undefined;
  Customers: undefined;
  Invoices: undefined;
  Expenses: undefined;
  Documents: { filter?: string } | undefined;
  /** UAE document expiry dashboard (expired / expiring / valid / missing). */
  AdminDocumentExpiry: undefined;
  Support: { tab?: SupportTab } | undefined;
  AIAssistant: undefined;
  Settings: { section?: string } | undefined;
  Profile: undefined;
  /** Admin notification centre (bell on the dashboard). */
  AdminNotifications: undefined;
  /** Global admin record search (search icon on the dashboard). */
  AdminSearch: undefined;
  /** Full lifecycle view for one order. */
  OrderDetails: { id: string };
};

/** Stack living inside the Admin "Operations" tab (daily logistics work). */
export type AdminOperationsParamList = {
  Operations: undefined;
  Loads: AdminLoadsParams | undefined;
  Orders: AdminOrdersParams | undefined;
  Fleet: NavigatorScreenParams<AdminFleetParamList>;
  AdminRecovery: undefined;
  AdminEquipment: undefined;
  AdminEquipmentRentals: undefined;
  /** Bespoke quotation / RFQ desk (not tied to a marketplace load). */
  AdminRFQ: undefined;
  /** Full RFQ record: scope, line-item builder, quote / revise / convert. */
  AdminRFQDetails: { quotationId: string };
  /** Read-only delivery ratings across every driver and transporter. */
  AdminRatings: undefined;
};

export type AdminStackParamList = {
  AdminTabs: undefined;
  AdminDashboard: undefined;
  Operations: NavigatorScreenParams<AdminOperationsParamList>;
  Finance: { tab?: FinanceTab } | undefined;
  Reports: { report?: string } | undefined;
  More: NavigatorScreenParams<AdminMoreParamList>;
};

export type CustomerTabParamList = {
  CustomerHome: undefined;
  CustomerLoads: undefined;
  CustomerOrders: undefined;
  CustomerTracking: undefined;
  CustomerAccount: undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList>;
  /** Language selector (also reachable from the More/Account hub). */
  Language: undefined;
  CustomerCreateLoad: undefined;
  CustomerTrackShipment: { orderId: string };
  CustomerRecoveryRequest: undefined;
  CustomerRecoveryTracking: { requestId: string };
  CustomerEquipmentCatalog: undefined;
  CustomerEquipmentDetails: { equipmentId: string };
  CustomerRentalTracking: { rentalId: string };
  CustomerMyRentals: undefined;
  /** Submit a bespoke quotation request (RFQ) for project / lifting work. */
  CustomerRFQRequest: undefined;
  /** Every quotation this customer has raised, with live status badges. */
  CustomerRFQList: undefined;
  /** One quotation: scope, priced line items, accept / reject decision. */
  CustomerRFQDetails: { quotationId: string };
  /** Full load information + the bids received for it. */
  CustomerLoadDetails: { loadId: string };
  /** In-app notification centre (no push infrastructure in this release). */
  CustomerNotifications: undefined;
  /** Help centre and support tickets. */
  CustomerSupport: undefined;
};

export type DriverTabParamList = {
  DriverHome: undefined;
  DriverMyTrip: undefined;
  DriverTracking: undefined;
  DriverEarnings: undefined;
  DriverAccount: undefined;
};

export type DriverStackParamList = {
  DriverTabs: NavigatorScreenParams<DriverTabParamList>;
  /** Language selector (also reachable from the More/Account hub). */
  Language: undefined;
  /** Assignments board (my assignments + open pool); reached from More. */
  DriverJobs: undefined;
  DriverRecoveryJobs: undefined;
  DriverEquipmentJobs: undefined;
  DriverTripHistory: undefined;
  DriverExpenses: undefined;
  DriverDocuments: undefined;
  DriverEditProfile: undefined;
  /** In-app notification centre (no push infrastructure in this release). */
  DriverNotifications: undefined;
  /** Help centre and support tickets. */
  DriverSupport: undefined;
};

export type TransporterTabParamList = {
  THome: undefined;
  TLoads: undefined;
  TOrders: undefined;
  /**
   * Fleet tab. Direct screen (not a nested stack): driver / truck / tracking
   * screens live once on TransporterStackParamList so they can be reached from
   * Home, More and the tab itself without duplicating registrations.
   */
  TFleet: undefined;
  /** "My Truck" tab for individual owners; see TFleet. */
  TMyTruck: undefined;
  TMore: undefined;
};

export type TransporterStackParamList = {
  TransporterTabs: NavigatorScreenParams<TransporterTabParamList>;
  /** Language selector (also reachable from the More hub). */
  Language: undefined;
  /** Owner-type selection ("Your Journey Starts Here"); required pre-tab gate. */
  TransporterOnboarding: { change?: boolean } | undefined;
      /** Live truck tracking for one of the fleet's running trips. */
  TransporterTracking: undefined;
  /** Trip lifecycle list (upcoming / active / completed). */
  TransporterTrips: undefined;
  /** Full lifecycle view for one order + its linked trip. */
  TransporterOrderDetails: { orderId: string };
  /** Full marketplace load information + bid / bookmark actions. */
  TransporterLoadDetails: { loadId: string };
  /** Detail + revise / withdraw for one submitted quotation. */
  TransporterBidDetails: { bidId: string };
  /** Financial ledger / transactions with date-range filters. */
  TransporterEarnings: undefined;
  /** Payment status board (paid / pending / processing / overdue). */
  TransporterPayments: undefined;
  /** Driver management under this transporter. */
  TransporterDrivers: undefined;
  /** Driver profile: documents, licence, assignment, trip history. */
  TransporterDriverDetails: { driverId: string };
  /** Truck profile: papers, assignment, status, maintenance. */
  TransporterTruckDetails: { vehicleId: string };
  /** Quotations submitted against marketplace loads. */
  TransporterMyBids: undefined;
  /** Bookmarked loads shortlist. */
  TransporterBookmarks: undefined;
  /**
   * Return-leg opportunities: `Available` loads whose origin matches a city
   * this transporter has just delivered into (see `findReverseLoads`).
   */
  TransporterReverseLoads: undefined;
  /** Alert centre: platform notifications for this transporter. */
  TransporterNotifications: undefined;
  /** Documents / compliance centre (trade license, fleet papers). */
  TransporterCompliance: undefined;
  /** Help center, FAQs and support tickets. */
  TransporterSupport: { ticketId?: string } | undefined;
  /** Owner / business profile with editing. */
  TransporterProfile: undefined;
  /** Read-only customer ratings: average, breakdown and every comment. */
  TransporterRatings: undefined;
  /** App settings: notifications, appearance, owner type, logout. */
  TransporterSettings: undefined;
};

/**
 * Every bottom-tab route name. Used by screens that dispatch a dynamic tab
 * route from a data table (e.g. Home quick actions) so the value is checked
 * against the real param list instead of a bare `string`.
 */
export type TransporterTabRouteName = keyof TransporterTabParamList;

/** Every root-stack route name; see {@link TransporterTabRouteName}. */
export type TransporterStackRouteName = keyof TransporterStackParamList;