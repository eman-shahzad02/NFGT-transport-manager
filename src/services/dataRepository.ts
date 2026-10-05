import AsyncStorage from '@react-native-async-storage/async-storage';
import { LOCALE } from '../constants/locale';
import { parseAmount } from '../utils/currency';
import { DEFAULT_LANGUAGE, resolveLanguage } from '../i18n';
import {
  Vehicle,
  Driver,
  Customer,
  Transporter,
  Load,
  Order,
  Trip,
  Expense,
  Payment,
  Bid,
  DriverDocument,
  Invoice,
  LedgerEntry,
  Notification,
  AppSettings,
  Document,
  Complaint,
  AdminUser,
  CompanySettings,
  RecoveryRequest,
  Equipment,
  EquipmentRental,
  Quotation,
  Rating,
  SavedLoadSearch,
} from '../types/data';

// Storage keys matching the web application
const STORAGE_KEYS = {
  vehicles: 'vehicles',
  drivers: 'drivers',
  customers: 'customers',
  transporters: 'transporters',
  loads: 'transportLoads',
  orders: 'orders',
  trips: 'trips',
  expenses: 'expenses',
  payments: 'payments',
  driverDocuments: 'driverDocuments',
  bids: 'bids',
  invoices: 'invoices',
  ledger: 'ledger',
  notifications: 'notifications',
  settings: 'appSettings',
  documents: 'documents',
  complaints: 'complaints',
  users: 'adminUsers',
  companySettings: 'companySettings',
  recoveryRequests: 'recoveryRequests',
  equipment: 'equipment',
  equipmentRentals: 'equipmentRentals',
  quotations: 'quotations',
  ratings: 'ratings',
  savedLoadSearches: 'savedLoadSearches',
};

/**
 * Settings returned when nothing is stored yet, and the recovery value if
 * storage is unreadable. `DEFAULT_LANGUAGE` comes from the canonical
 * registry, so a change of default propagates automatically.
 */
const DEFAULT_SETTINGS: AppSettings = {
  language: DEFAULT_LANGUAGE,
  theme: 'light',
  notifications: true,
};

class DataRepository {
  // Generic methods for data operations
  private async getData<T>(key: string): Promise<T[]> {
    try {
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return [];
    }
  }

  private async setData<T>(key: string, data: T[]): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      console.error(`Error saving ${key}:`, error);
      throw error;
    }
  }

  // Vehicle operations
  async getVehicles(): Promise<Vehicle[]> {
    return this.getData<Vehicle>(STORAGE_KEYS.vehicles);
  }

  async saveVehicles(vehicles: Vehicle[]): Promise<void> {
    return this.setData(STORAGE_KEYS.vehicles, vehicles);
  }

  async addVehicle(vehicle: Omit<Vehicle, 'id'>): Promise<Vehicle> {
    const vehicles = await this.getVehicles();
    const newId = `VH-${String(vehicles.length + 1).padStart(3, '0')}`;
    const newVehicle = { ...vehicle, id: newId };
    await this.saveVehicles([...vehicles, newVehicle]);
    return newVehicle;
  }

  async updateVehicle(id: string, updates: Partial<Vehicle>): Promise<void> {
    const vehicles = await this.getVehicles();
    const updated = vehicles.map(v => v.id === id ? { ...v, ...updates } : v);
    await this.saveVehicles(updated);
  }

  async deleteVehicle(id: string): Promise<void> {
    const vehicles = await this.getVehicles();
    const filtered = vehicles.filter(v => v.id !== id);
    await this.saveVehicles(filtered);
  }

  // Driver operations
  async getDrivers(): Promise<Driver[]> {
    return this.getData<Driver>(STORAGE_KEYS.drivers);
  }

  async saveDrivers(drivers: Driver[]): Promise<void> {
    return this.setData(STORAGE_KEYS.drivers, drivers);
  }

  async addDriver(driver: Omit<Driver, 'id'>): Promise<Driver> {
    const drivers = await this.getDrivers();
    const newId = `DR-${String(drivers.length + 1).padStart(3, '0')}`;
    const newDriver = { ...driver, id: newId };
    await this.saveDrivers([...drivers, newDriver]);
    return newDriver;
  }

  async updateDriver(id: string, updates: Partial<Driver>): Promise<void> {
    const drivers = await this.getDrivers();
    const updated = drivers.map(d => d.id === id ? { ...d, ...updates } : d);
    await this.saveDrivers(updated);
  }

  async deleteDriver(id: string): Promise<void> {
    const drivers = await this.getDrivers();
    const filtered = drivers.filter(d => d.id !== id);
    await this.saveDrivers(filtered);
  }

  // Customer operations
  async getCustomers(): Promise<Customer[]> {
    return this.getData<Customer>(STORAGE_KEYS.customers);
  }

  async saveCustomers(customers: Customer[]): Promise<void> {
    return this.setData(STORAGE_KEYS.customers, customers);
  }

  async addCustomer(customer: Omit<Customer, 'id'>): Promise<Customer> {
    const customers = await this.getCustomers();
    const newId = `CU-${String(customers.length + 1).padStart(3, '0')}`;
    const newCustomer = { ...customer, id: newId };
    await this.saveCustomers([...customers, newCustomer]);
    return newCustomer;
  }

  async updateCustomer(id: string, updates: Partial<Customer>): Promise<void> {
    const customers = await this.getCustomers();
    const updated = customers.map(c => c.id === id ? { ...c, ...updates } : c);
    await this.saveCustomers(updated);
  }

  async deleteCustomer(id: string): Promise<void> {
    const customers = await this.getCustomers();
    const filtered = customers.filter(c => c.id !== id);
    await this.saveCustomers(filtered);
  }

  // Transporter operations
  async getTransporters(): Promise<Transporter[]> {
    return this.getData<Transporter>(STORAGE_KEYS.transporters);
  }

  async saveTransporters(transporters: Transporter[]): Promise<void> {
    return this.setData(STORAGE_KEYS.transporters, transporters);
  }

  async addTransporter(transporter: Omit<Transporter, 'id'>): Promise<Transporter> {
    const transporters = await this.getTransporters();
    const newId = `TP-${String(transporters.length + 1).padStart(3, '0')}`;
    const newTransporter = { ...transporter, id: newId, earnings: 0 };
    await this.saveTransporters([...transporters, newTransporter]);
    return newTransporter;
  }

  async updateTransporter(id: string, updates: Partial<Transporter>): Promise<void> {
    const transporters = await this.getTransporters();
    const updated = transporters.map(t => t.id === id ? { ...t, ...updates } : t);
    await this.saveTransporters(updated);
  }

  async deleteTransporter(id: string): Promise<void> {
    const transporters = await this.getTransporters();
    const filtered = transporters.filter(t => t.id !== id);
    await this.saveTransporters(filtered);
  }

  // Load operations
  async getLoads(): Promise<Load[]> {
    return this.getData<Load>(STORAGE_KEYS.loads);
  }

  async saveLoads(loads: Load[]): Promise<void> {
    return this.setData(STORAGE_KEYS.loads, loads);
  }

  async addLoad(load: Omit<Load, 'id'>): Promise<Load> {
    const loads = await this.getLoads();
    const newId = `LD-${String(loads.length + 1).padStart(3, '0')}`;
    const newLoad = { ...load, id: newId };
    await this.saveLoads([...loads, newLoad]);
    return newLoad;
  }

  async updateLoad(id: string, updates: Partial<Load>): Promise<void> {
    const loads = await this.getLoads();
    const updated = loads.map(l => l.id === id ? { ...l, ...updates } : l);
    await this.saveLoads(updated);
  }

  async deleteLoad(id: string): Promise<void> {
    const loads = await this.getLoads();
    const filtered = loads.filter(l => l.id !== id);
    await this.saveLoads(filtered);
  }

  // Order operations
  async getOrders(): Promise<Order[]> {
    return this.getData<Order>(STORAGE_KEYS.orders);
  }

  async saveOrders(orders: Order[]): Promise<void> {
    return this.setData(STORAGE_KEYS.orders, orders);
  }

  async addOrder(order: Omit<Order, 'id'>): Promise<Order> {
    const orders = await this.getOrders();
    const newId = `ORD-${String(orders.length + 1).padStart(3, '0')}`;
    const newOrder = { ...order, id: newId };
    await this.saveOrders([...orders, newOrder]);
    return newOrder;
  }

  async updateOrder(id: string, updates: Partial<Order>): Promise<void> {
    const orders = await this.getOrders();
    const updated = orders.map(o => o.id === id ? { ...o, ...updates } : o);
    await this.saveOrders(updated);
  }

  async getOrderById(id: string): Promise<Order | null> {
    const orders = await this.getOrders();
    return orders.find(o => o.id === id) ?? null;
  }

  async deleteOrder(id: string): Promise<void> {
    const orders = await this.getOrders();
    const filtered = orders.filter(o => o.id !== id);
    await this.saveOrders(filtered);
  }

  /**
   * One-way data migration (audit Risk 5).
   *
   * `Order.amount` used to be typed `string`, so records written by older
   * builds can hold `"AED 5,100"`, `"5100"` or any other free text, while
   * `Payment.amount` / `Invoice.amount` / `Bid.amount` were always numbers.
   * This walks the stored orders and rewrites any string `amount` as a number
   * using the SAME cleanup `formatCurrency` applies (see `parseAmount`), so a
   * legacy value can never be rendered as `AED 0` or break arithmetic.
   *
   * Idempotent: a second run finds nothing to convert. Returns the number of
   * records converted (and how many were unrecoverable, coerced to 0).
   */
  async migrateLegacyAmounts(): Promise<number> {
    const orders = await this.getData<Record<string, unknown>>(STORAGE_KEYS.orders);
    if (orders.length === 0) return 0;

    let migrated = 0;
    let invalid = 0;
    let changed = false;

    const normalised = orders.map(order => {
      const raw = order.amount;
      if (typeof raw === 'number') return order;

      const parsed = parseAmount(raw as string | null | undefined);
      changed = true;
      if (Number.isFinite(parsed)) {
        migrated += 1;
      } else {
        // Malformed ("abc", "", null) — keep the record usable but shout about it.
        invalid += 1;
        console.warn(
          `[migrateLegacyAmounts] ${String(order.id ?? 'unknown order')}: unparseable amount ` +
          `${JSON.stringify(raw)} — set to 0`
        );
      }
      return { ...order, amount: Number.isFinite(parsed) ? parsed : 0 };
    });

    if (changed) {
      await this.setData(STORAGE_KEYS.orders, normalised);
      console.log(
        `[migrateLegacyAmounts] converted ${migrated} legacy string amount(s) to numbers` +
        (invalid > 0 ? ` (${invalid} unparseable, set to 0)` : '')
      );
    } else {
      console.log('[migrateLegacyAmounts] no legacy string amounts found — nothing to do');
    }

    return migrated;
  }

  /**
   * Read-only integrity audit for the ratings store.
   *
   * A `Rating` with `ratedEntityType: 'transporter'` is only reachable in the
   * UI when its order actually links a transporter (`transporterId` or
   * `transporterName`) — see `ratingService.resolveOrderRatedEntities`. A
   * rating that breaks that rule still counts towards the transporter's
   * average on TransporterRatings, so it is reported rather than shown.
   *
   * DELIBERATELY NON-DESTRUCTIVE / NON-REPAIRING. The seed shipped one such
   * record (RT-002 pointed at ORD-001, which has no transporter), and it is
   * fixed at the seed now — but on a real device a stored rating can be
   * legitimately orphaned (transporter detached from the order after the fact,
   * or a server record the order no longer mirrors). Guessing which is true
   * would risk destroying or silently mis-filing real customer feedback, so
   * this only logs and lets a human decide.
   *
   * Idempotent and side-effect free: it never writes to the store.
   * Returns the ids it flagged so callers can surface them if they want to.
   */
  async auditRatingOrderLinks(): Promise<string[]> {
    const [ratings, orders] = await Promise.all([
      this.getRatings(),
      this.getData<Record<string, unknown>>(STORAGE_KEYS.orders),
    ]);
    if (ratings.length === 0 || orders.length === 0) return [];

    const orderById = new Map(orders.map(order => [String(order.id), order]));
    const flagged: string[] = [];

    ratings.forEach(rating => {
      if (rating.ratedEntityType !== 'transporter') return;
      const order = orderById.get(rating.orderId);
      if (!order) {
        flagged.push(rating.id);
        console.warn(
          `[auditRatingOrderLinks] ${rating.id}: transporter rating points at unknown ` +
            `order ${rating.orderId} — not shown in the UI, still counted in ${rating.ratedEntityId}'s average`
        );
        return;
      }
      if (order.transporterId || order.transporterName) return;
      flagged.push(rating.id);
      console.warn(
        `[auditRatingOrderLinks] ${rating.id}: transporter rating for ` +
          `${rating.ratedEntityId} points at order ${rating.orderId}, which links no ` +
          `transporter — not shown in the UI, still counted in ${rating.ratedEntityId}'s average`
      );
    });

    if (flagged.length === 0) {
      console.log('[auditRatingOrderLinks] every transporter rating matches its order — OK');
    }

    return flagged;
  }

  // Recovery request operations
  async getRecoveryRequests(): Promise<RecoveryRequest[]> {
    return this.getData<RecoveryRequest>(STORAGE_KEYS.recoveryRequests);
  }

  async saveRecoveryRequests(recoveryRequests: RecoveryRequest[]): Promise<void> {
    return this.setData(STORAGE_KEYS.recoveryRequests, recoveryRequests);
  }

  async addRecoveryRequest(request: Omit<RecoveryRequest, 'id'>): Promise<RecoveryRequest> {
    const recoveryRequests = await this.getRecoveryRequests();
    const newId = `RC-${String(recoveryRequests.length + 1).padStart(3, '0')}`;
    const newRequest = { ...request, id: newId };
    await this.saveRecoveryRequests([...recoveryRequests, newRequest]);
    return newRequest;
  }

  async updateRecoveryRequest(id: string, updates: Partial<RecoveryRequest>): Promise<void> {
    const recoveryRequests = await this.getRecoveryRequests();
    const updated = recoveryRequests.map(r => (r.id === id ? { ...r, ...updates } : r));
    await this.saveRecoveryRequests(updated);
  }

  async deleteRecoveryRequest(id: string): Promise<void> {
    const recoveryRequests = await this.getRecoveryRequests();
    const filtered = recoveryRequests.filter(r => r.id !== id);
    await this.saveRecoveryRequests(filtered);
  }

  // Equipment operations
  async getEquipment(): Promise<Equipment[]> {
    return this.getData<Equipment>(STORAGE_KEYS.equipment);
  }

  async saveEquipment(equipment: Equipment[]): Promise<void> {
    return this.setData(STORAGE_KEYS.equipment, equipment);
  }

  async addEquipment(equipment: Omit<Equipment, 'id'>): Promise<Equipment> {
    const equipmentList = await this.getEquipment();
    const newId = `EQ-${String(equipmentList.length + 1).padStart(3, '0')}`;
    const newEquipment = { ...equipment, id: newId };
    await this.saveEquipment([...equipmentList, newEquipment]);
    return newEquipment;
  }

  async updateEquipment(id: string, updates: Partial<Equipment>): Promise<void> {
    const equipmentList = await this.getEquipment();
    const updated = equipmentList.map(item => (item.id === id ? { ...item, ...updates } : item));
    await this.saveEquipment(updated);
  }

  async deleteEquipment(id: string): Promise<void> {
    const equipmentList = await this.getEquipment();
    await this.saveEquipment(equipmentList.filter(item => item.id !== id));
  }

  // Equipment rental operations
  async getEquipmentRentals(): Promise<EquipmentRental[]> {
    return this.getData<EquipmentRental>(STORAGE_KEYS.equipmentRentals);
  }

  async saveEquipmentRentals(rentals: EquipmentRental[]): Promise<void> {
    return this.setData(STORAGE_KEYS.equipmentRentals, rentals);
  }

  async addEquipmentRental(rental: Omit<EquipmentRental, 'id'>): Promise<EquipmentRental> {
    const rentals = await this.getEquipmentRentals();
    const newId = `ER-${String(rentals.length + 1).padStart(3, '0')}`;
    const newRental = { ...rental, id: newId };
    await this.saveEquipmentRentals([...rentals, newRental]);
    return newRental;
  }

  async updateEquipmentRental(id: string, updates: Partial<EquipmentRental>): Promise<void> {
    const rentals = await this.getEquipmentRentals();
    const updated = rentals.map(item => (item.id === id ? { ...item, ...updates } : item));
    await this.saveEquipmentRentals(updated);
  }

  async deleteEquipmentRental(id: string): Promise<void> {
    const rentals = await this.getEquipmentRentals();
    await this.saveEquipmentRentals(rentals.filter(item => item.id !== id));
  }

  // Quotation / RFQ operations (bespoke project logistics module)
  async getQuotations(): Promise<Quotation[]> {
    return this.getData<Quotation>(STORAGE_KEYS.quotations);
  }

  async saveQuotations(quotations: Quotation[]): Promise<void> {
    return this.setData(STORAGE_KEYS.quotations, quotations);
  }

  async addQuotation(quotation: Omit<Quotation, 'id'>): Promise<Quotation> {
    const quotations = await this.getQuotations();
    const newId = `RFQ-${String(quotations.length + 1).padStart(3, '0')}`;
    const newQuotation = { ...quotation, id: newId };
    await this.saveQuotations([...quotations, newQuotation]);
    return newQuotation;
  }

  async updateQuotation(id: string, updates: Partial<Quotation>): Promise<void> {
    const quotations = await this.getQuotations();
    const updated = quotations.map(item => (item.id === id ? { ...item, ...updates } : item));
    await this.saveQuotations(updated);
  }

  async deleteQuotation(id: string): Promise<void> {
    const quotations = await this.getQuotations();
    await this.saveQuotations(quotations.filter(item => item.id !== id));
  }

  // Rating operations (order-based delivery feedback)
  async getRatings(): Promise<Rating[]> {
    return this.getData<Rating>(STORAGE_KEYS.ratings);
  }

  async saveRatings(ratings: Rating[]): Promise<void> {
    return this.setData(STORAGE_KEYS.ratings, ratings);
  }

  async addRating(rating: Omit<Rating, 'id'>): Promise<Rating> {
    const ratings = await this.getRatings();
    const newId = `RT-${String(ratings.length + 1).padStart(3, '0')}`;
    const newRating = { ...rating, id: newId };
    await this.saveRatings([...ratings, newRating]);
    return newRating;
  }

  async updateRating(id: string, updates: Partial<Rating>): Promise<void> {
    const ratings = await this.getRatings();
    const updated = ratings.map(item => (item.id === id ? { ...item, ...updates } : item));
    await this.saveRatings(updated);
  }

  async deleteRating(id: string): Promise<void> {
    const ratings = await this.getRatings();
    await this.saveRatings(ratings.filter(item => item.id !== id));
  }

  // Saved load searches (transporter marketplace filter presets)
  async getSavedLoadSearches(): Promise<SavedLoadSearch[]> {
    return this.getData<SavedLoadSearch>(STORAGE_KEYS.savedLoadSearches);
  }

  async saveSavedLoadSearches(searches: SavedLoadSearch[]): Promise<void> {
    return this.setData(STORAGE_KEYS.savedLoadSearches, searches);
  }

  /**
   * One transporter's saved searches, newest first.
   *
   * Filtering happens here rather than in the screen so the scoping rule lives
   * with the store. A row whose `transporterId` is blank is treated as owned by
   * nobody and is never returned — safer than handing another user's presets to
   * the wrong person.
   */
  async getSavedLoadSearchesFor(transporterId: string): Promise<SavedLoadSearch[]> {
    if (!transporterId) return [];
    const all = await this.getSavedLoadSearches();
    return all
      .filter(s => s.transporterId === transporterId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /**
   * Id is `SS-###` off the length of the WHOLE store (not the caller's slice),
   * matching how every other `addX` in this repository allocates ids. Ids can
   * therefore be reused after a delete — the same pre-existing behaviour as
   * trips/quotes/ratings.
   */
  async addSavedLoadSearch(
    search: Omit<SavedLoadSearch, 'id'>
  ): Promise<SavedLoadSearch> {
    const all = await this.getSavedLoadSearches();
    const newId = `SS-${String(all.length + 1).padStart(3, '0')}`;
    const newSearch = { ...search, id: newId };
    await this.saveSavedLoadSearches([...all, newSearch]);
    return newSearch;
  }

  async updateSavedLoadSearch(
    id: string,
    updates: Partial<SavedLoadSearch>
  ): Promise<void> {
    const all = await this.getSavedLoadSearches();
    await this.saveSavedLoadSearches(
      all.map(item => (item.id === id ? { ...item, ...updates } : item))
    );
  }

  async deleteSavedLoadSearch(id: string): Promise<void> {
    const all = await this.getSavedLoadSearches();
    await this.saveSavedLoadSearches(all.filter(item => item.id !== id));
  }

  /**
   * Average stars + count for one driver or transporter, computed from the
   * stored ratings. Returns 0 / 0 when the entity has never been rated so
   * callers can render "No ratings yet" without a null check.
   */
  async getAverageRating(
    entityId: string,
    entityType: Rating['ratedEntityType']
  ): Promise<{ average: number; count: number }> {
    const ratings = await this.getRatings();
    const mine = ratings.filter(
      rating => rating.ratedEntityId === entityId && rating.ratedEntityType === entityType
    );
    if (mine.length === 0) return { average: 0, count: 0 };
    const total = mine.reduce((sum, rating) => sum + rating.stars, 0);
    return { average: total / mine.length, count: mine.length };
  }

  // Trip operations
  async getTrips(): Promise<Trip[]> {
    return this.getData<Trip>(STORAGE_KEYS.trips);
  }

  async saveTrips(trips: Trip[]): Promise<void> {
    return this.setData(STORAGE_KEYS.trips, trips);
  }

  async addTrip(trip: Omit<Trip, 'id'>): Promise<Trip> {
    const trips = await this.getTrips();
    const newId = `TR-${String(trips.length + 1).padStart(3, '0')}`;
    const newTrip = { ...trip, id: newId };
    await this.saveTrips([...trips, newTrip]);
    return newTrip;
  }

  async updateTrip(id: string, updates: Partial<Trip>): Promise<void> {
    const trips = await this.getTrips();
    const updated = trips.map(t => t.id === id ? { ...t, ...updates } : t);
    await this.saveTrips(updated);
  }

  async deleteTrip(id: string): Promise<void> {
    const trips = await this.getTrips();
    const filtered = trips.filter(t => t.id !== id);
    await this.saveTrips(filtered);
  }

  // Expense operations
  async getExpenses(): Promise<Expense[]> {
    return this.getData<Expense>(STORAGE_KEYS.expenses);
  }

  async saveExpenses(expenses: Expense[]): Promise<void> {
    return this.setData(STORAGE_KEYS.expenses, expenses);
  }

  async addExpense(expense: Omit<Expense, 'id'>): Promise<Expense> {
    const expenses = await this.getExpenses();
    const newId = `EX-${String(expenses.length + 1).padStart(3, '0')}`;
    const newExpense = { ...expense, id: newId };
    await this.saveExpenses([...expenses, newExpense]);
    return newExpense;
  }

  async updateExpense(id: string, updates: Partial<Expense>): Promise<void> {
    const expenses = await this.getExpenses();
    const updated = expenses.map(e => e.id === id ? { ...e, ...updates } : e);
    await this.saveExpenses(updated);
  }

  async deleteExpense(id: string): Promise<void> {
    const expenses = await this.getExpenses();
    const filtered = expenses.filter(e => e.id !== id);
    await this.saveExpenses(filtered);
  }

  // Payment operations
  async getPayments(): Promise<Payment[]> {
    return this.getData<Payment>(STORAGE_KEYS.payments);
  }

  async savePayments(payments: Payment[]): Promise<void> {
    return this.setData(STORAGE_KEYS.payments, payments);
  }

  async addPayment(payment: Omit<Payment, 'id'>): Promise<Payment> {
    const payments = await this.getPayments();
    const newId = `PAY-${String(payments.length + 1).padStart(3, '0')}`;
    const newPayment = { ...payment, id: newId };
    await this.savePayments([...payments, newPayment]);
    return newPayment;
  }

  async updatePayment(id: string, updates: Partial<Payment>): Promise<void> {
    const payments = await this.getPayments();
    const updated = payments.map(p => p.id === id ? { ...p, ...updates } : p);
    await this.savePayments(updated);
  }

  async deletePayment(id: string): Promise<void> {
    const payments = await this.getPayments();
    const filtered = payments.filter(p => p.id !== id);
    await this.savePayments(filtered);
  }

  // Driver document operations (driver panel)
  async getDriverDocuments(): Promise<DriverDocument[]> {
    return this.getData<DriverDocument>(STORAGE_KEYS.driverDocuments);
  }

  async saveDriverDocuments(documents: DriverDocument[]): Promise<void> {
    return this.setData(STORAGE_KEYS.driverDocuments, documents);
  }

  async addDriverDocument(
    document: Omit<DriverDocument, 'id'>
  ): Promise<DriverDocument> {
    const documents = await this.getDriverDocuments();
    const newId = `DOC-${Date.now().toString(36).toUpperCase()}-${String(
      documents.length + 1
    ).padStart(3, '0')}`;
    const newDocument = { ...document, id: newId };
    await this.saveDriverDocuments([...documents, newDocument]);
    return newDocument;
  }

  async deleteDriverDocument(id: string): Promise<void> {
    const documents = await this.getDriverDocuments();
    const filtered = documents.filter(d => d.id !== id);
    await this.saveDriverDocuments(filtered);
  }

  // Bid operations (transporter panel quotations)
  async getBids(): Promise<Bid[]> {
    return this.getData<Bid>(STORAGE_KEYS.bids);
  }

  async saveBids(bids: Bid[]): Promise<void> {
    return this.setData(STORAGE_KEYS.bids, bids);
  }

  async addBid(bid: Omit<Bid, 'id'>): Promise<Bid> {
    const bids = await this.getBids();
    const newId = `BD-${String(bids.length + 1).padStart(3, '0')}`;
    const newBid = { ...bid, id: newId };
    await this.saveBids([...bids, newBid]);
    return newBid;
  }

  async updateBid(id: string, updates: Partial<Bid>): Promise<void> {
    const bids = await this.getBids();
    const updated = bids.map(b => (b.id === id ? { ...b, ...updates } : b));
    await this.saveBids(updated);
  }

  async deleteBid(id: string): Promise<void> {
    const bids = await this.getBids();
    const filtered = bids.filter(b => b.id !== id);
    await this.saveBids(filtered);
  }

  // Invoice operations
  async getInvoices(): Promise<Invoice[]> {
    return this.getData<Invoice>(STORAGE_KEYS.invoices);
  }

  async saveInvoices(invoices: Invoice[]): Promise<void> {
    return this.setData(STORAGE_KEYS.invoices, invoices);
  }

  async addInvoice(invoice: Omit<Invoice, 'id'>): Promise<Invoice> {
    const invoices = await this.getInvoices();
    const newId = `INV-${String(invoices.length + 1).padStart(4, '0')}`;
    const newInvoice = { ...invoice, id: newId };
    await this.saveInvoices([...invoices, newInvoice]);
    return newInvoice;
  }

  async updateInvoice(id: string, updates: Partial<Invoice>): Promise<void> {
    const invoices = await this.getInvoices();
    const updated = invoices.map(i => i.id === id ? { ...i, ...updates } : i);
    await this.saveInvoices(updated);
  }

  async deleteInvoice(id: string): Promise<void> {
    const invoices = await this.getInvoices();
    const filtered = invoices.filter(i => i.id !== id);
    await this.saveInvoices(filtered);
  }

  // Ledger operations
  async getLedger(): Promise<LedgerEntry[]> {
    return this.getData<LedgerEntry>(STORAGE_KEYS.ledger);
  }

  async saveLedger(ledger: LedgerEntry[]): Promise<void> {
    return this.setData(STORAGE_KEYS.ledger, ledger);
  }

  async addLedgerEntry(entry: Omit<LedgerEntry, 'id'>): Promise<LedgerEntry> {
    const ledger = await this.getLedger();
    const newId = `LED-${String(ledger.length + 1).padStart(4, '0')}`;
    const currentBalance = ledger.length > 0 ? ledger[ledger.length - 1].balance || 0 : 0;
    const newBalance = entry.type === 'credit' 
      ? currentBalance + entry.amount 
      : currentBalance - entry.amount;
    const newEntry = { ...entry, id: newId, balance: newBalance };
    await this.saveLedger([...ledger, newEntry]);
    return newEntry;
  }

  async updateLedgerEntry(id: string, updates: Partial<LedgerEntry>): Promise<void> {
    const ledger = await this.getLedger();
    const updated = ledger.map(l => l.id === id ? { ...l, ...updates } : l);
    await this.saveLedger(updated);
  }

  async deleteLedgerEntry(id: string): Promise<void> {
    const ledger = await this.getLedger();
    const filtered = ledger.filter(l => l.id !== id);
    await this.saveLedger(filtered);
  }

  // Notification operations
  async getNotifications(): Promise<Notification[]> {
    return this.getData<Notification>(STORAGE_KEYS.notifications);
  }

  async saveNotifications(notifications: Notification[]): Promise<void> {
    return this.setData(STORAGE_KEYS.notifications, notifications);
  }

  async addNotification(notification: Omit<Notification, 'id'>): Promise<Notification> {
    const notifications = await this.getNotifications();
    const newId = `NOT-${Date.now().toString(36).toUpperCase()}`;
    const newNotification = { ...notification, id: newId };
    await this.saveNotifications([newNotification, ...notifications]);
    return newNotification;
  }

  async markNotificationAsRead(id: string): Promise<void> {
    const notifications = await this.getNotifications();
    const updated = notifications.map(n => n.id === id ? { ...n, isRead: true } : n);
    await this.saveNotifications(updated);
  }

  /** Mark every notification owned by a user as read (used by the admin centre). */
  async markAllNotificationsAsRead(userId: string): Promise<void> {
    const notifications = await this.getNotifications();
    const updated = notifications.map(n =>
      n.userId === userId ? { ...n, isRead: true } : n
    );
    await this.saveNotifications(updated);
  }

  async clearNotifications(): Promise<void> {
    await this.saveNotifications([]);
  }

  // Settings operations
  async getSettings(): Promise<AppSettings> {
    try {
      const settings = await AsyncStorage.getItem(STORAGE_KEYS.settings);
      if (!settings) return DEFAULT_SETTINGS;
      const parsed = JSON.parse(settings) as Partial<AppSettings>;
      // Storage is an untrusted boundary: a value written by an older build
      // (or hand-edited) may hold a language code this build no longer knows.
      // Coerce it here so every caller receives a supported code and never
      // has to defend against `undefined` downstream.
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        language: resolveLanguage(parsed.language),
      };
    } catch (error) {
      console.error('Error reading settings:', error);
      return DEFAULT_SETTINGS;
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving settings:', error);
      throw error;
    }
  }

  // Document operations
  async getDocuments(): Promise<Document[]> {
    return this.getData<Document>(STORAGE_KEYS.documents);
  }

  async saveDocuments(documents: Document[]): Promise<void> {
    return this.setData(STORAGE_KEYS.documents, documents);
  }

  async addDocument(document: Omit<Document, 'id'>): Promise<Document> {
    const documents = await this.getDocuments();
    const newId = `DOC-${Date.now().toString(36).toUpperCase()}`;
    const newDocument = { ...document, id: newId };
    await this.saveDocuments([...documents, newDocument]);
    return newDocument;
  }

  async deleteDocument(id: string): Promise<void> {
    const documents = await this.getDocuments();
    const filtered = documents.filter(d => d.id !== id);
    await this.saveDocuments(filtered);
  }

  async getDocumentsByEntity(entityType: string, entityId: string): Promise<Document[]> {
    const documents = await this.getDocuments();
    return documents.filter(d => d.entityType === entityType && d.entityId === entityId);
  }

  async updateDocument(id: string, updates: Partial<Document>): Promise<void> {
    const documents = await this.getDocuments();
    const updated = documents.map(d => (d.id === id ? { ...d, ...updates } : d));
    await this.saveDocuments(updated);
  }

  // Complaint / ticket / dispute operations (support module)
  async getComplaints(): Promise<Complaint[]> {
    return this.getData<Complaint>(STORAGE_KEYS.complaints);
  }

  async saveComplaints(complaints: Complaint[]): Promise<void> {
    return this.setData(STORAGE_KEYS.complaints, complaints);
  }

  async addComplaint(complaint: Omit<Complaint, 'id'>): Promise<Complaint> {
    const complaints = await this.getComplaints();
    const newId = `CPL-${String(complaints.length + 1).padStart(4, '0')}`;
    const newComplaint: Complaint = { ...complaint, id: newId };
    await this.saveComplaints([newComplaint, ...complaints]);
    return newComplaint;
  }

  async updateComplaint(id: string, updates: Partial<Complaint>): Promise<void> {
    const complaints = await this.getComplaints();
    const updated = complaints.map(c =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
    );
    await this.saveComplaints(updated);
  }

  async deleteComplaint(id: string): Promise<void> {
    const complaints = await this.getComplaints();
    const filtered = complaints.filter(c => c.id !== id);
    await this.saveComplaints(filtered);
  }

  // Admin user operations (users & permissions)
  async getUsers(): Promise<AdminUser[]> {
    return this.getData<AdminUser>(STORAGE_KEYS.users);
  }

  async saveUsers(users: AdminUser[]): Promise<void> {
    return this.setData(STORAGE_KEYS.users, users);
  }

  async addUser(user: Omit<AdminUser, 'id'>): Promise<AdminUser> {
    const users = await this.getUsers();
    const newId = `AU-${String(users.length + 1).padStart(3, '0')}`;
    const newUser: AdminUser = { ...user, id: newId };
    await this.saveUsers([...users, newUser]);
    return newUser;
  }

  async updateUser(id: string, updates: Partial<AdminUser>): Promise<void> {
    const users = await this.getUsers();
    const updated = users.map(u => (u.id === id ? { ...u, ...updates } : u));
    await this.saveUsers(updated);
  }

  async deleteUser(id: string): Promise<void> {
    const users = await this.getUsers();
    const filtered = users.filter(u => u.id !== id);
    await this.saveUsers(filtered);
  }

  // Company settings (company / pricing / workflow configuration)
  async getCompanySettings(): Promise<CompanySettings> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.companySettings);
      if (raw) return JSON.parse(raw);
    } catch (error) {
      console.error('Error reading company settings:', error);
    }
    return {
            companyName: 'NFGT Transport Manager',
      shortName: 'NFGT',
      email: 'support@nfgt.ae',
      phone: '+971 2 555 1234',
      address: 'M-17, Mussafah Industrial Area, Abu Dhabi, UAE',
      trn: '100234567800003',
      currency: LOCALE.currencyCode,
      commissionPercent: 8,
      taxPercent: LOCALE.vatPercent,
      minLoadPrice: 250,
      paymentTermsDays: 14,
      allowBids: true,
      bidWindowHours: 48,
      loadExpiryDays: 7,
      autoAssignTrips: false,
      requirePOD: true,
      requiredDriverDocs: ['emirates_id', 'driving_license'],
      requiredVehicleDocs: ['mulkiya', 'insurance'],
      documentExpiryAlertDays: 30,
      notifyNewLoad: true,
      notifyBidReceived: true,
      notifyPaymentReceived: true,
      notifyComplaintRaised: true,
    };
  }

  async saveCompanySettings(settings: CompanySettings): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.companySettings, JSON.stringify(settings));
    } catch (error) {
      console.error('Error saving company settings:', error);
      throw error;
    }
  }

  // Initialize with sample data if empty
  async initializeSampleData(): Promise<void> {
    // Normalise legacy money BEFORE anything seeds or reads orders, so every
    // record in the store already matches the current `Order` type.
    await this.migrateLegacyAmounts();
    // Then reconcile Order.status / Trip.status against workflowStatus (Risk 9).
    // Imported lazily to keep this repository free of a service-level cycle.
    const { repairOrderConsistency } = await import('./orderTransition');
    await repairOrderConsistency();
    // Then flag (never repair) transporter ratings whose order links no
    // transporter — invisible in the UI but still counted in an average.
    await this.auditRatingOrderLinks();

    const recoveryRequests = await this.getRecoveryRequests();
    if (recoveryRequests.length === 0) {
      await this.saveRecoveryRequests([
        {
          id: 'RC-001',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          vehicleMake: 'Toyota',
          vehicleModel: 'Land Cruiser',
          vehiclePlate: 'AD-1024',
          issueType: 'flat_tyre',
          issueDescription: 'Front left tyre needs a wheel lift.',
          towType: 'wheel_lift',
          location: { lat: 24.4539, lng: 54.4773, address: 'Mussafah Industrial Area, Abu Dhabi' },
          destination: { lat: 24.4531, lng: 54.4856, address: 'Al Reef Auto Workshop, Abu Dhabi' },
          status: 'in_progress',
          statusHistory: [
            { status: 'requested', at: '2026-09-24 08:10' },
            { status: 'dispatched', at: '2026-09-24 08:25' },
            { status: 'en_route', at: '2026-09-24 08:40' },
            { status: 'arrived', at: '2026-09-24 09:05' },
            { status: 'in_progress', at: '2026-09-24 09:15' },
          ],
          assignedDriverId: 'DR-001',
          assignedDriverName: 'Ali Raza',
          assignedVehicleId: 'VH-001',
          eta: 'Today, 9:45 AM',
          price: 350,
          paymentStatus: 'pending',
          createdAt: '2026-09-24T08:10:00.000Z',
        },
        {
          id: 'RC-002',
          customerId: 'CU-002',
          customerName: 'XYZ Traders',
          customerPhone: '06-555-2002',
          vehicleMake: 'Nissan',
          vehicleModel: 'Patrol',
          vehiclePlate: 'DX-8842',
          issueType: 'battery',
          issueDescription: 'Vehicle will not start near the warehouse entrance.',
          towType: 'none_roadside_only',
          location: { lat: 24.4128, lng: 54.5503, address: 'Khalifa City, Abu Dhabi' },
          status: 'requested',
          statusHistory: [{ status: 'requested', at: '2026-09-24 09:20' }],
          price: 180,
          paymentStatus: 'pending',
          createdAt: '2026-09-24T09:20:00.000Z',
        },
        {
          id: 'RC-003',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          vehicleMake: 'Mitsubishi',
          vehicleModel: 'Pajero',
          vehiclePlate: 'AD-7719',
          issueType: 'breakdown',
          issueDescription: 'Engine warning and vehicle immobilised on the access road.',
          towType: 'flatbed',
          location: { lat: 24.1186, lng: 54.4834, address: 'Al Reef, Abu Dhabi' },
          destination: { lat: 24.4539, lng: 54.4773, address: 'Mussafah Service Centre, Abu Dhabi' },
          status: 'completed',
          statusHistory: [
            { status: 'requested', at: '2026-09-23 14:05' },
            { status: 'dispatched', at: '2026-09-23 14:20' },
            { status: 'en_route', at: '2026-09-23 14:35' },
            { status: 'arrived', at: '2026-09-23 15:00' },
            { status: 'in_progress', at: '2026-09-23 15:10' },
            { status: 'completed', at: '2026-09-23 16:25' },
          ],
          assignedDriverId: 'DR-001',
          assignedDriverName: 'Ali Raza',
          assignedVehicleId: 'VH-004',
          eta: 'Today, 4:30 PM',
          price: 650,
          paymentStatus: 'paid',
          createdAt: '2026-09-23T14:05:00.000Z',
          completedAt: '2026-09-23T16:25:00.000Z',
        },
      ]);
    }

    const equipment = await this.getEquipment();
    if (equipment.length === 0) {
      await this.saveEquipment([
        {
          id: 'EQ-001',
          name: '50 Ton Mobile Crane',
          category: 'crane',
          plateOrSerial: 'MCR-5001',
          capacity: '50 Ton',
          operatorRequired: true,
          status: 'rented',
          dailyRate: 2800,
          weeklyRate: 16800,
          monthlyRate: 56000,
          notes: 'Mussafah and ICAD project sites; delivery mobilisation applies.',
          createdAt: '2026-09-20T07:30:00.000Z',
        },
        {
          id: 'EQ-002',
          name: '25 Ton Mobile Crane',
          category: 'crane',
          plateOrSerial: 'MCR-2502',
          capacity: '25 Ton',
          operatorRequired: true,
          status: 'available',
          dailyRate: 1800,
          weeklyRate: 10800,
          monthlyRate: 36000,
          notes: 'Certified mobile crane based at Mussafah Industrial Area.',
          createdAt: '2026-09-20T07:35:00.000Z',
        },
        {
          id: 'EQ-003',
          name: '40ft Lowbed Trailer',
          category: 'lowbed',
          plateOrSerial: 'AD-LB-4012',
          capacity: '40ft · 30 Ton',
          operatorRequired: true,
          status: 'available',
          dailyRate: 950,
          weeklyRate: 5200,
          monthlyRate: 18000,
          notes: 'For project cargo between Mussafah, ICAD and Khalifa Port.',
          createdAt: '2026-09-20T07:40:00.000Z',
        },
        {
          id: 'EQ-004',
          name: '20ft Flatbed Trailer',
          category: 'flatbed',
          plateOrSerial: 'AD-FB-2008',
          capacity: '20ft · 12 Ton',
          operatorRequired: false,
          status: 'available',
          dailyRate: 450,
          weeklyRate: 2400,
          monthlyRate: 8200,
          notes: 'Available for customer collection or NFGT delivery.',
          createdAt: '2026-09-20T07:45:00.000Z',
        },
        {
          id: 'EQ-005',
          name: '5 Ton Forklift',
          category: 'forklift',
          plateOrSerial: 'ICAD-FL-0504',
          capacity: '5,000 kg',
          operatorRequired: true,
          status: 'rented',
          dailyRate: 350,
          weeklyRate: 1800,
          monthlyRate: 6200,
          notes: 'Diesel forklift with 4.5m mast; ICAD yard delivery available.',
          createdAt: '2026-09-20T07:50:00.000Z',
        },
        {
          id: 'EQ-006',
          name: 'Heavy Cargo Trailer',
          category: 'trailer',
          plateOrSerial: 'KPT-TR-6010',
          capacity: '60ft · 55 Ton',
          operatorRequired: true,
          status: 'maintenance',
          dailyRate: 1400,
          weeklyRate: 7800,
          monthlyRate: 26000,
          notes: 'Annual inspection in progress; return to service requires sign-off.',
          createdAt: '2026-09-20T07:55:00.000Z',
        },
      ]);
    }

    const equipmentRentals = await this.getEquipmentRentals();
    if (equipmentRentals.length === 0) {
      await this.saveEquipmentRentals([
        {
          id: 'ER-001',
          equipmentId: 'EQ-001',
          equipmentName: '50 Ton Mobile Crane',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          startDate: '2026-09-26',
          endDate: '2026-09-28',
          billingPeriod: 'daily',
          rate: 2800,
          operatorIncluded: true,
          assignedOperatorId: 'DR-001',
          assignedOperatorName: 'Ali Raza',
          deliveryLocation: 'Mussafah Industrial Area, Abu Dhabi',
          siteContactPhone: '050-1234567',
          status: 'confirmed',
          statusHistory: [
            { status: 'requested', at: '2026-09-24T08:10:00.000Z' },
            { status: 'confirmed', at: '2026-09-24T08:35:00.000Z' },
          ],
          totalAmount: 8400,
          paymentStatus: 'pending',
          notes: 'Mobilisation to the ICAD project gate before 07:30.',
          createdAt: '2026-09-24T08:10:00.000Z',
        },
        {
          id: 'ER-002',
          equipmentId: 'EQ-005',
          equipmentName: '5 Ton Forklift',
          customerId: 'CU-002',
          customerName: 'XYZ Traders',
          customerPhone: '06-555-2002',
          startDate: '2026-09-25',
          endDate: '2026-09-30',
          billingPeriod: 'weekly',
          rate: 350,
          operatorIncluded: true,
          assignedOperatorId: 'DR-003',
          assignedOperatorName: 'Ahmed Ali',
          deliveryLocation: 'ICAD Yard 3, Abu Dhabi',
          siteContactPhone: '054-9876543',
          status: 'in_use',
          statusHistory: [
            { status: 'requested', at: '2026-09-22T09:00:00.000Z' },
            { status: 'confirmed', at: '2026-09-22T09:20:00.000Z' },
            { status: 'delivered', at: '2026-09-25T07:10:00.000Z' },
            { status: 'in_use', at: '2026-09-25T07:30:00.000Z' },
          ],
          totalAmount: 2100,
          paymentStatus: 'pending',
          createdAt: '2026-09-22T09:00:00.000Z',
        },
        {
          id: 'ER-003',
          equipmentId: 'EQ-003',
          equipmentName: '40ft Lowbed Trailer',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          startDate: '2026-09-18',
          endDate: '2026-09-20',
          billingPeriod: 'daily',
          rate: 950,
          operatorIncluded: true,
          assignedOperatorId: 'DR-001',
          assignedOperatorName: 'Ali Raza',
          deliveryLocation: 'Khalifa Port, Abu Dhabi',
          siteContactPhone: '050-1234567',
          status: 'returned',
          statusHistory: [
            { status: 'requested', at: '2026-09-15T08:00:00.000Z' },
            { status: 'confirmed', at: '2026-09-15T08:20:00.000Z' },
            { status: 'delivered', at: '2026-09-18T06:45:00.000Z' },
            { status: 'in_use', at: '2026-09-18T07:00:00.000Z' },
            { status: 'returned', at: '2026-09-20T16:30:00.000Z' },
          ],
          totalAmount: 2850,
          paymentStatus: 'paid',
          createdAt: '2026-09-15T08:00:00.000Z',
          completedAt: '2026-09-20T16:30:00.000Z',
        },
      ]);
    }

    const quotations = await this.getQuotations();
    if (quotations.length === 0) {
      await this.saveQuotations([
        {
          id: 'RFQ-001',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          companyName: 'Gulf Horizon Contracting LLC',
          serviceType: 'project_logistics',
          scopeDescription:
            'Door-to-door movement of a 2.5 MVA power transformer from the supplier yard in Jebel Ali to the Expo Site substation pad, including offloading, shunting and placement on the plinth. Escort and route survey required.',
          siteLocation: 'Expo Site, Dubai South, Dubai',
          requestedDate: '2026-10-05',
          status: 'submitted',
          statusHistory: [{ status: 'submitted', at: '2026-09-25T07:20:00.000Z' }],
          createdAt: '2026-09-25T07:20:00.000Z',
        },
        {
          id: 'RFQ-002',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          companyName: 'Gulf Horizon Contracting LLC',
          serviceType: 'heavy_lifting',
          scopeDescription:
            'Crane hire for a structural steel lift at the ICAD project site: four 12-tonne trusses to be lifted from ground level to the second-floor deck between 09:00 and 16:00, with a certified operator and a banksman on site.',
          siteLocation: 'ICAD Gate 4, Abu Dhabi',
          requestedDate: '2026-10-01',
          status: 'quoted',
          statusHistory: [
            { status: 'submitted', at: '2026-09-22T09:05:00.000Z' },
            { status: 'under_review', at: '2026-09-22T11:40:00.000Z' },
            { status: 'quoted', at: '2026-09-23T08:15:00.000Z' },
          ],
          lineItems: [
            {
              id: 'LI-001',
              description: '50 Ton Mobile Crane with certified operator',
              quantity: 2,
              unit: 'day',
              rate: 4800,
              amount: 9600,
            },
            {
              id: 'LI-002',
              description: 'Rigging crew (2 riggers + 1 banksman)',
              quantity: 2,
              unit: 'day',
              rate: 1400,
              amount: 2800,
            },
            {
              id: 'LI-003',
              description: 'Mob mobilisation / demobilisation to ICAD Gate 4',
              quantity: 1,
              unit: 'trip',
              rate: 2200,
              amount: 2200,
            },
          ],
          subtotal: 14600,
          vatAmount: 730,
          totalAmount: 15330,
          validUntil: '2026-10-10',
          internalNotes:
            'Rate held at the ICAD contract rate; margin is thin but the account is strategic.',
          createdAt: '2026-09-22T09:05:00.000Z',
          quotedAt: '2026-09-23T08:15:00.000Z',
        },
        {
          id: 'RFQ-003',
          customerId: 'CU-002',
          customerName: 'XYZ Traders',
          customerPhone: '06-555-2002',
          companyName: 'XYZ Traders',
          serviceType: 'relocation',
          scopeDescription:
            'Full site relocation for our textile finishing unit: 12 machines to be packed, loaded, transported and re-commissioned over two consecutive nights between the old Al Quoz unit and the new Jebel Ali facility.',
          siteLocation: 'Al Quoz Industrial Area 3 to Jebel Ali Free Zone, Dubai',
          requestedDate: '2026-09-28',
          status: 'accepted',
          statusHistory: [
            { status: 'submitted', at: '2026-09-16T10:30:00.000Z' },
            { status: 'under_review', at: '2026-09-16T13:00:00.000Z' },
            { status: 'quoted', at: '2026-09-17T09:45:00.000Z' },
            { status: 'accepted', at: '2026-09-18T08:20:00.000Z' },
          ],
          lineItems: [
            {
              id: 'LI-004',
              description: 'Packing and crating of 12 production machines',
              quantity: 12,
              unit: 'lump sum',
              rate: 450,
              amount: 5400,
            },
            {
              id: 'LI-005',
              description: 'Night shift crew for loading and unloading',
              quantity: 16,
              unit: 'hour',
              rate: 95,
              amount: 1520,
            },
            {
              id: 'LI-006',
              description: 'Round-trip line haul, Al Quoz to Jebel Ali',
              quantity: 2,
              unit: 'trip',
              rate: 3800,
              amount: 7600,
            },
            {
              id: 'LI-007',
              description: 'Re-commissioning and alignment support',
              quantity: 1,
              unit: 'lump sum',
              rate: 3100,
              amount: 3100,
            },
          ],
          subtotal: 17620,
          vatAmount: 881,
          totalAmount: 18501,
          validUntil: '2026-09-26',
          internalNotes: 'Signed off by operations. Awaiting customer to confirm the start date.',
          createdAt: '2026-09-16T10:30:00.000Z',
          quotedAt: '2026-09-17T09:45:00.000Z',
          respondedAt: '2026-09-18T08:20:00.000Z',
        },
        {
          id: 'RFQ-004',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          customerPhone: '06-555-1001',
          companyName: 'Gulf Horizon Contracting LLC',
          serviceType: 'freight',
          scopeDescription:
            'Abnormal load movement: a 24 m pre-cast concrete girder set from the casting yard in Habtoor to the interchange works at Yas Island, needing a pilot vehicle, night permit and two escort cars.',
          siteLocation: 'Habtoor, Sharjah to Yas Island, Abu Dhabi',
          requestedDate: '2026-09-12',
          status: 'converted',
          statusHistory: [
            { status: 'submitted', at: '2026-09-03T08:10:00.000Z' },
            { status: 'under_review', at: '2026-09-03T10:00:00.000Z' },
            { status: 'quoted', at: '2026-09-04T09:30:00.000Z' },
            { status: 'accepted', at: '2026-09-05T11:00:00.000Z' },
            { status: 'converted', at: '2026-09-05T11:20:00.000Z' },
          ],
          lineItems: [
            {
              id: 'LI-008',
              description: 'Abnormal load trailer and certified driver',
              quantity: 1,
              unit: 'lump sum',
              rate: 26000,
              amount: 26000,
            },
            {
              id: 'LI-009',
              description: 'Police pilot and permit handling',
              quantity: 1,
              unit: 'lump sum',
              rate: 4500,
              amount: 4500,
            },
            {
              id: 'LI-010',
              description: 'Escort vehicles (2)',
              quantity: 2,
              unit: 'day',
              rate: 900,
              amount: 1800,
            },
          ],
          subtotal: 32300,
          vatAmount: 1615,
          totalAmount: 33915,
          validUntil: '2026-09-20',
          internalNotes: 'Converted to ORD-004 on customer acceptance.',
          convertedOrderId: 'ORD-004',
          createdAt: '2026-09-03T08:10:00.000Z',
          quotedAt: '2026-09-04T09:30:00.000Z',
          respondedAt: '2026-09-05T11:00:00.000Z',
        },
        {
          id: 'RFQ-005',
          customerId: 'CU-002',
          customerName: 'XYZ Traders',
          customerPhone: '06-555-2002',
          companyName: 'XYZ Traders',
          serviceType: 'other',
          scopeDescription:
            'Urgent same-week collection and export packing of 8 pallets of spare parts from the Ruwais warehouse for onward sea freight from Khalifa Port.',
          siteLocation: 'Ruwais Industrial City, Abu Dhabi',
          requestedDate: '2026-08-30',
          status: 'expired',
          statusHistory: [
            { status: 'submitted', at: '2026-08-24T09:00:00.000Z' },
            { status: 'under_review', at: '2026-08-24T12:30:00.000Z' },
            { status: 'quoted', at: '2026-08-25T10:15:00.000Z' },
          ],
          lineItems: [
            {
              id: 'LI-011',
              description: 'Warehouse collection and export crating',
              quantity: 8,
              unit: 'pallet',
              rate: 320,
              amount: 2560,
            },
            {
              id: 'LI-012',
              description: 'Port delivery to Khalifa Port, Abu Dhabi',
              quantity: 1,
              unit: 'trip',
              rate: 2400,
              amount: 2400,
            },
          ],
          subtotal: 4960,
          vatAmount: 248,
          totalAmount: 5208,
          validUntil: '2026-09-02',
          internalNotes:
            'Customer never responded before the validity date. Close as expired; they may come back.',
          createdAt: '2026-08-24T09:00:00.000Z',
          quotedAt: '2026-08-25T10:15:00.000Z',
        },
      ]);
    }

    const vehicles = await this.getVehicles();
    if (vehicles.length === 0) {
      await this.saveVehicles([
        {
          id: 'VH-001',
          number: 'AD-1024',
          type: 'Truck',
          driver: 'Ali Raza',
          status: 'active',
        },
        {
          id: 'VH-002',
          number: 'DX-8842',
          type: 'Trailer',
          driver: 'Usman Khan',
          status: 'available',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'VH-003',
          number: 'SH-3118',
          type: 'Truck',
          driver: 'Ahmed Ali',
          status: 'active',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'VH-004',
          number: 'AD-7719',
          type: 'Flatbed',
          driver: 'Rashid Al Marzooqi',
          status: 'active',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'VH-005',
          number: 'DX-3364',
          type: 'Box Truck',
          driver: 'Imran Sheikh',
          status: 'available',
          transporterId: 'TP-002',
          transporterName: 'Jebel Ali Freight LLC',
        },
        {
          id: 'VH-006',
          number: 'AU-9042',
          type: 'Reefer',
          driver: 'Unassigned',
          status: 'maintenance',
          transporterId: 'TP-002',
          transporterName: 'Jebel Ali Freight LLC',
        },
      ]);
    }

    const drivers = await this.getDrivers();
    if (drivers.length === 0) {
      await this.saveDrivers([
        {
          id: 'DR-001',
          name: 'Ali Raza',
          phone: '050-1234567',
          license: 'LIC-1001',
          status: 'active',
          address: 'Mussafah M-17, Abu Dhabi',
          rating: 4.8,
        },
        {
          id: 'DR-002',
          name: 'Usman Khan',
          phone: '052-7654321',
          license: 'LIC-1002',
          status: 'active',
          address: 'Al Sanaiya, Al Ain',
          rating: 4.6,
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'DR-003',
          name: 'Ahmed Ali',
          phone: '054-9876543',
          license: 'LIC-1003',
          status: 'available',
          address: 'Khalifa City, Abu Dhabi',
          rating: 4.9,
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'DR-004',
          name: 'Rashid Al Marzooqi',
          phone: '050-4455661',
          license: 'LIC-1004',
          status: 'active',
          address: 'Al Nahyan, Abu Dhabi',
          rating: 4.7,
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
        {
          id: 'DR-005',
          name: 'Imran Sheikh',
          phone: '056-2233445',
          license: 'LIC-1005',
          status: 'available',
          address: 'Sharjah Industrial Area, Sharjah',
          rating: 4.4,
          transporterId: 'TP-002',
          transporterName: 'Jebel Ali Freight LLC',
        },
      ]);
    }

    const customers = await this.getCustomers();
    if (customers.length === 0) {
      await this.saveCustomers([
        {
          id: 'CU-001',
                    name: 'ABC Logistics',
          phone: '06-555-1001',
          email: 'abc@nfgt.ae',
          address: 'Mussafah, Abu Dhabi',
          trn: '100987654300003',
          status: 'active',
        },
        {
          id: 'CU-002',
                    name: 'XYZ Traders',
          phone: '06-555-2002',
          email: 'xyz@nfgt.ae',
          address: 'Industrial Area, Dubai',
          trn: '100456789000003',
          status: 'active',
        },
      ]);
    }

    const transporters = await this.getTransporters();
    if (transporters.length === 0) {
      const licenceExpiry = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      await this.saveTransporters([
        {
          id: 'TP-001',
          name: 'Mussafah Transport LLC',
                    contact: 'Fleet Operations',
          phone: '02-555-3030',
          email: 'fleet@mussafah-transport.ae',
          city: 'Abu Dhabi',
          documents: 'TLD-8891-AUH',
          trn: '100111222333003',
          documentsExpiry: licenceExpiry,
          status: 'active',
          earnings: 0,
        },
        {
          id: 'TP-002',
          name: 'Jebel Ali Freight LLC',
                    contact: 'Dispatch Desk',
          phone: '04-555-4040',
          email: 'dispatch@jebelali-freight.ae',
          city: 'Jebel Ali',
          documents: 'TLD-4412-JSY',
          trn: '100444555666003',
          status: 'active',
          earnings: 0,
        },
      ]);
    }

    const loads = await this.getLoads();
    if (loads.length === 0) {
      await this.saveLoads([
        {
          id: 'LD-001',
          from: 'Abu Dhabi',
          to: 'Riyadh',
          date: '30 Jan, 11:45 AM',
          price: 'AED 675 - 800',
          minPrice: 675,
          truckType: 'Flatbed 2 Axle-12M',
          trucks: 7,
          cargo: 'Building & Construction Items - Concrete',
          category: 'Cross Border',
          state: 'Abu Dhabi',
          status: 'Available',
        },
        {
          id: 'LD-002',
          from: 'Dubai',
          to: 'Madinah',
          date: '30 Jan, 11:45 AM',
          price: 'AED 700 - 820',
          minPrice: 700,
          truckType: 'Box - 2 Axle',
          trucks: 7,
          cargo: 'Building & Construction Items - Concrete',
          category: 'Cross Border',
          state: 'Dubai',
          status: 'Available',
        },
        // Customer-scoped sample request (visible in the customer panel)
        {
          id: 'LD-003',
          from: 'Mussafah Industrial Area, Abu Dhabi',
          to: 'Jebel Ali, Dubai',
          date: '22 Aug, 09:00 AM',
          price: 'AED 280 - 330',
          minPrice: 280,
          truckType: 'Box - 2 Axle',
          trucks: 2,
          cargo: 'Textiles - Fabric Bales',
          category: 'Domestic',
          state: 'Dubai',
          status: 'Submitted',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          pickupDate: '2026-08-22',
          weightTons: 12,
          notes: 'Load between 9 AM and 11 AM. Loading dock available.',
          createdAt: '2026-08-22T09:00:00.000Z',
        },
        // ---- Newly posted UAE domestic loads ----
        {
          id: 'LD-004',
          from: 'Mussafah, Abu Dhabi',
          to: 'Jebel Ali, Dubai',
          date: '19 Sep, 10:00 AM',
          price: 'AED 280 - 320',
          minPrice: 280,
          truckType: 'Flatbed 2 Axle-10M',
          trucks: 2,
          cargo: 'Construction Steel - Rebar Bundles',
          category: 'Domestic',
          state: 'Dubai',
          status: 'Available',
        },
        {
          id: 'LD-005',
          from: 'Mussafah, Abu Dhabi',
          to: 'Ruwais, Al Dhafra',
          date: '18 Sep, 08:30 AM',
          price: 'AED 210 - 240',
          minPrice: 210,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 2,
          cargo: 'Petrochemical Spares - ISO Tanks',
          category: 'Domestic',
          state: 'Al Dhafra',
          status: 'Available',
        },
        {
          id: 'LD-006',
          from: 'Mussafah, Abu Dhabi',
          to: 'Khalifa Port, Abu Dhabi',
          date: '19 Sep, 11:00 AM',
          price: 'AED 180 - 210',
          minPrice: 180,
          truckType: 'Box - 2 Axle',
          trucks: 1,
          cargo: 'FMCG - Beverages (Palletized)',
          category: 'Domestic',
          state: 'Abu Dhabi',
          status: 'Available',
        },
        {
          id: 'LD-007',
          from: 'Mussafah Industrial Area, Abu Dhabi',
          to: 'Sharjah Industrial Area, Sharjah',
          date: '17 Sep, 09:00 AM',
          price: 'AED 220 - 260',
          minPrice: 220,
          truckType: 'Box - 2 Axle',
          trucks: 2,
          cargo: 'Packaging Materials - Cartons',
          category: 'Domestic',
          state: 'Sharjah',
          status: 'Available',
        },
        {
          id: 'LD-008',
          from: 'Mussafah, Abu Dhabi',
          to: 'Ajman, Ajman',
          date: '18 Sep, 02:00 PM',
          price: 'AED 160 - 185',
          minPrice: 160,
          truckType: 'Box - 2 Axle',
          trucks: 1,
          cargo: 'Office Furniture - Desks & Chairs',
          category: 'Domestic',
          state: 'Ajman',
          status: 'Available',
        },
        {
          id: 'LD-009',
          from: 'Mussafah, Abu Dhabi',
          to: 'Al Ain, Abu Dhabi',
          date: '16 Sep, 10:30 AM',
          price: 'AED 140 - 160',
          minPrice: 140,
          truckType: 'Box - 2 Axle',
          trucks: 1,
          cargo: 'Dates & Foodstuff - Palletized',
          category: 'Domestic',
          state: 'Al Ain',
          status: 'Available',
        },
        {
          id: 'LD-010',
          from: 'Mussafah Industrial Area, Abu Dhabi',
          to: 'Fujairah Port, Fujairah',
          date: '15 Sep, 07:00 AM',
          price: 'AED 340 - 390',
          minPrice: 340,
          truckType: 'Flatbed 2 Axle-10M',
          trucks: 2,
          cargo: 'Generators - Loaded Roll-on',
          category: 'Domestic',
          state: 'Fujairah',
          status: 'Available',
        },
        {
          id: 'LD-011',
          from: 'Mussafah, Abu Dhabi',
          to: 'Jebel Ali, Dubai',
          date: '19 Sep, 01:00 PM',
          price: 'AED 310 - 350',
          minPrice: 310,
          truckType: 'Box - 3 Axle',
          trucks: 1,
          cargo: 'Pharmaceuticals - Temp Controlled (Reefer)',
          category: 'Domestic',
          state: 'Dubai',
          status: 'Available',
        },
        {
          id: 'LD-012',
          from: 'Mussafah, Abu Dhabi',
          to: 'Ruwais, Al Dhafra',
          date: '18 Sep, 03:00 PM',
          price: 'AED 260 - 300',
          minPrice: 260,
          truckType: 'Box - 2 Axle',
          trucks: 1,
          cargo: 'Foodstuff - Palletized (Fresh)',
          category: 'Domestic',
          state: 'Al Dhafra',
          status: 'Available',
        },
        {
          id: 'LD-013',
          from: 'Mussafah, Abu Dhabi',
          to: 'Khalid Port, Sharjah',
          date: '17 Sep, 12:00 PM',
          price: 'AED 190 - 220',
          minPrice: 190,
          truckType: 'Flatbed 2 Axle-10M',
          trucks: 2,
          cargo: 'FMCG - Beverages (Palletized)',
          category: 'Domestic',
          state: 'Sharjah',
          status: 'Available',
        },
        // ---- GCC cross-border loads ----
        {
          id: 'LD-014',
          from: 'Jebel Ali, Dubai',
          to: 'Riyadh, Saudi Arabia',
          date: '17 Sep, 10:00 AM',
          price: 'AED 4900 - 5400',
          minPrice: 4900,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 3,
          cargo: 'Building Materials - Cement & Steel',
          category: 'Cross Border',
          state: 'Saudi Arabia',
          status: 'Available',
        },
        {
          id: 'LD-015',
          from: 'Jebel Ali, Dubai',
          to: 'Riyadh, Saudi Arabia',
          date: '17 Sep, 10:30 AM',
          price: 'AED 5200 - 5800',
          minPrice: 5200,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 2,
          cargo: 'Inverter Batteries - Sealed Units',
          category: 'Cross Border',
          state: 'Saudi Arabia',
          status: 'Available',
        },
        {
          id: 'LD-016',
          from: 'Mussafah, Abu Dhabi',
          to: 'Riyadh, Saudi Arabia',
          date: '16 Sep, 09:00 AM',
          price: 'AED 5100 - 5600',
          minPrice: 5100,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 3,
          cargo: 'Machinery - Industrial Pumps & Valves',
          category: 'Cross Border',
          state: 'Saudi Arabia',
          status: 'Available',
        },
        {
          id: 'LD-017',
          from: 'Abu Dhabi, Abu Dhabi',
          to: 'Salalah, Oman',
          date: '14 Sep, 08:00 AM',
          price: 'AED 2100 - 2350',
          minPrice: 2100,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 2,
          cargo: 'Building Materials - Steel Beams',
          category: 'Cross Border',
          state: 'Oman',
          status: 'Available',
        },
        {
          id: 'LD-018',
          from: 'Jebel Ali, Dubai',
          to: 'Salalah, Oman',
          date: '13 Sep, 06:00 AM',
          price: 'AED 2250 - 2500',
          minPrice: 2250,
          truckType: 'Flatbed 3 Axle-12M',
          trucks: 2,
          cargo: 'Steel Sections - Structural',
          category: 'Cross Border',
          state: 'Oman',
          status: 'Available',
        },
        {
          id: 'LD-019',
          from: 'Mussafah Industrial Area, Abu Dhabi',
          to: 'Ruwi, Fujairah',
          date: '17 Sep, 04:00 PM',
          price: 'AED 200 - 225',
          minPrice: 200,
          truckType: 'Box - 2 Axle',
          trucks: 1,
          cargo: 'Foodstuff - General Cargo',
          category: 'Domestic',
          state: 'Fujairah',
          status: 'Available',
        },
        {
          id: 'LD-020',
          from: 'Mussafah Industrial Area, Abu Dhabi',
          to: 'Jebel Ali, Dubai',
          date: '09 Oct, 09:00 AM',
          price: 'AED 290 - 340',
          minPrice: 290,
          truckType: 'Box - 2 Axle',
          trucks: 2,
          cargo: 'Textiles - Fabric Bales',
          category: 'Domestic',
          state: 'Dubai',
          status: 'Submitted',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          pickupDate: '2026-10-09',
          weightTons: 12,
          notes: 'Load between 9 AM and 11 AM. Loading dock available.',
          createdAt: '2026-09-09T09:00:00.000Z',
        },
      ]);
    }

    const orders = await this.getOrders();
    if (orders.length === 0) {
      await this.saveOrders([
        {
          id: 'ORD-001',
          customer: 'ABC Logistics',
          orderDate: '2026-09-10',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Jebel Ali, Dubai',
          cargo: 'Electronics',
          quantity: '10 Tons',
          amount: 25500,
          status: 'completed',
          customerId: 'CU-001',
          driverName: 'Ali Raza',
          vehicleNumber: 'AD-1024',
          paymentStatus: 'paid',
          workflowStatus: 'Completed',
          progressPct: 100,
          distanceKm: 42,
          statusHistory: [
            { status: 'Order Created', at: '2026-09-10 08:30' },
            { status: 'Vehicle Assigned', at: '2026-09-10 10:15' },
            { status: 'Driver Assigned', at: '2026-09-11 08:00' },
            { status: 'Loaded', at: '2026-09-11 13:40' },
            { status: 'In Transit', at: '2026-09-11 14:05' },
            { status: 'Delivered', at: '2026-09-12 09:20' },
            { status: 'Completed', at: '2026-09-12 11:00' },
          ],
        },
        {
          id: 'ORD-002',
          customer: 'XYZ Traders',
          orderDate: '2026-09-12',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          cargo: 'Textiles',
          quantity: '5 Tons',
          amount: 15500,
          status: 'in-transit',
          customerId: 'CU-002',
          driverName: 'Usman Khan',
          vehicleNumber: 'DX-8842',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
          paymentStatus: 'pending',
          workflowStatus: 'In Transit',
          eta: 'Today, 6:30 PM',
          progressPct: 64,
          distanceKm: 12,
          statusHistory: [
            { status: 'Order Created', at: '2026-09-12 09:00' },
            { status: 'Vehicle Assigned', at: '2026-09-12 10:30' },
            { status: 'Driver Assigned', at: '2026-09-12 11:45' },
            { status: 'Loading Pending', at: '2026-09-12 13:00' },
            { status: 'In Transit', at: '2026-09-12 15:10' },
          ],
        },
        // Driver-panel demo job: assigned to Ali Raza awaiting acceptance.
        {
          id: 'ORD-003',
          customer: 'ABC Logistics',
          orderDate: '2026-09-24',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          cargo: 'Industrial Machinery',
          quantity: '8 Tons',
          amount: 18500,
          status: 'confirmed',
          customerId: 'CU-001',
          driverName: 'Ali Raza',
          vehicleNumber: 'AD-1024',
          paymentStatus: 'pending',
          workflowStatus: 'Driver Assigned',
          eta: 'Tomorrow, 5:00 PM',
          progressPct: 27,
          distanceKm: 20,
          jobState: 'pending',
          statusHistory: [
            { status: 'Order Created', at: '2026-09-24 09:15' },
            { status: 'Vehicle Assigned', at: '2026-09-24 10:40' },
            { status: 'Driver Assigned', at: '2026-09-25 08:05' },
          ],
        },
        // Transporter-panel demo history: fulfilled by Mussafah Transport LLC.
        {
          id: 'ORD-004',
          customer: 'XYZ Traders',
          orderDate: '2026-08-17',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          cargo: 'FMCG - Palletized Goods',
          quantity: '9 Tons',
          amount: 17000,
          status: 'completed',
          customerId: 'CU-002',
          driverName: 'Usman Khan',
          vehicleNumber: 'DX-8842',
          paymentStatus: 'paid',
          workflowStatus: 'Completed',
          progressPct: 100,
          distanceKm: 25,
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
          statusHistory: [
            { status: 'Order Created', at: '2026-08-17 09:40' },
            { status: 'Vehicle Assigned', at: '2026-08-17 11:20' },
            { status: 'Driver Assigned', at: '2026-08-18 06:00' },
            { status: 'Loaded', at: '2026-08-18 06:15' },
            { status: 'In Transit', at: '2026-08-18 06:30' },
            { status: 'Delivered', at: '2026-08-19 11:45' },
            { status: 'Completed', at: '2026-08-19 13:00' },
          ],
        },
      ]);
    }

    // Order-based delivery ratings for the two COMPLETED seed orders
    // (ORD-001 / ORD-004). ORD-002 and ORD-003 are still in transit, so they
    // deliberately carry no rating yet - the customer screen only offers the
    // form once an order reaches 'completed'.
    const ratings = await this.getRatings();
    if (ratings.length === 0) {
      await this.saveRatings([
        {
          id: 'RT-001',
          orderId: 'ORD-001',
          raterRole: 'customer',
          raterId: 'CU-001',
          raterName: 'ABC Logistics',
          ratedEntityType: 'driver',
          ratedEntityId: 'DR-001',
          ratedEntityName: 'Ali Raza',
          stars: 5,
          comment:
            'Arrived ahead of schedule and called the site contact before reversing in. Very smooth handover.',
          createdAt: '2026-09-12T12:10:00.000Z',
        },
        {
          id: 'RT-002',
          // ORD-004 — NOT ORD-001. RT-002 rates a TRANSPORTER, and ORD-001 has
          // no transporterId / transporterName, so the rating could never be
          // reached in the UI while still counting towards TP-001's average.
          // ORD-004 is the completed order that actually links TP-001.
          orderId: 'ORD-004',
          raterRole: 'customer',
          raterId: 'CU-001',
          raterName: 'ABC Logistics',
          ratedEntityType: 'transporter',
          ratedEntityId: 'TP-001',
          ratedEntityName: 'Mussafah Transport LLC',
          stars: 4,
          createdAt: '2026-09-12T12:12:00.000Z',
        },
        {
          id: 'RT-003',
          orderId: 'ORD-004',
          raterRole: 'customer',
          raterId: 'CU-002',
          raterName: 'XYZ Traders',
          ratedEntityType: 'driver',
          ratedEntityId: 'DR-002',
          ratedEntityName: 'Usman Khan',
          stars: 4,
          comment: 'Careful driver, cargo arrived without any damage.',
          createdAt: '2026-08-19T14:00:00.000Z',
        },
        {
          id: 'RT-004',
          orderId: 'ORD-004',
          raterRole: 'customer',
          raterId: 'CU-002',
          raterName: 'XYZ Traders',
          ratedEntityType: 'transporter',
          ratedEntityId: 'TP-001',
          ratedEntityName: 'Mussafah Transport LLC',
          stars: 5,
          comment:
            'Best transporter we have worked with on the Mussafah run. Dispatch answered every call.',
          createdAt: '2026-08-19T14:02:00.000Z',
        },
        {
          id: 'RT-005',
          orderId: 'ORD-004',
          raterRole: 'admin',
          raterId: 'AU-002',
          raterName: 'Ops Manager',
          ratedEntityType: 'driver',
          ratedEntityId: 'DR-002',
          ratedEntityName: 'Usman Khan',
          stars: 3,
          comment: 'POD was signed 40 minutes after the agreed slot - keep an eye on timing.',
          createdAt: '2026-08-20T09:00:00.000Z',
        },
        {
          id: 'RT-006',
          orderId: 'ORD-001',
          raterRole: 'admin',
          raterId: 'AU-002',
          raterName: 'Ops Manager',
          ratedEntityType: 'driver',
          ratedEntityId: 'DR-001',
          ratedEntityName: 'Ali Raza',
          stars: 5,
          createdAt: '2026-09-13T08:30:00.000Z',
        },
        {
          id: 'RT-007',
          orderId: 'ORD-004',
          raterRole: 'transporter',
          raterId: 'TP-001',
          raterName: 'Mussafah Transport LLC',
          ratedEntityType: 'driver',
          ratedEntityId: 'DR-002',
          ratedEntityName: 'Usman Khan',
          stars: 4,
          comment: 'Reliable on the long haul and keeps the truck properly maintained.',
          createdAt: '2026-08-20T10:15:00.000Z',
        },
      ]);
    }

    const trips = await this.getTrips();
    if (trips.length === 0) {
      await this.saveTrips([
        {
          id: 'TR-001',
          customer: 'ABC Logistics',
          driver: 'Ali Raza',
          vehicle: 'AD-1024',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Jebel Ali, Dubai',
          status: 'completed',
          orderId: 'ORD-001',
          progressPct: 100,
          distanceKm: 42,
          startedAt: '2026-09-11T14:05:00.000Z',
          completedAt: '2026-09-12T09:20:00.000Z',
          driverEarnings: 5100,
          updatedAt: '2026-09-12T11:00:00.000Z',
        },
        {
          id: 'TR-002',
          customer: 'XYZ Traders',
          driver: 'Usman Khan',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
          vehicle: 'DX-8842',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          status: 'in-transit',
          orderId: 'ORD-002',
          eta: 'Today, 6:30 PM',
          progressPct: 64,
          distanceKm: 12,
          updatedAt: '2026-09-25T10:00:00.000Z',
        },
        {
          id: 'TR-003',
          customer: 'ABC Logistics',
          driver: 'Ali Raza',
          vehicle: 'AD-1024',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          status: 'pending',
          orderId: 'ORD-003',
          eta: 'Tomorrow, 5:00 PM',
          progressPct: 27,
          distanceKm: 20,
          updatedAt: '2026-09-25T08:05:00.000Z',
        },
        {
          id: 'TR-004',
          customer: 'XYZ Traders',
          driver: 'Usman Khan',
          vehicle: 'DX-8842',
          pickup: 'Mussafah Industrial Area, Abu Dhabi',
          delivery: 'Mussafah Industrial Area, Abu Dhabi',
          status: 'completed',
          orderId: 'ORD-004',
          progressPct: 100,
          distanceKm: 25,
          startedAt: '2026-08-18T06:30:00.000Z',
          completedAt: '2026-08-19T11:45:00.000Z',
          driverEarnings: 1700,
          updatedAt: '2026-08-19T13:00:00.000Z',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
        },
      ]);
    }

    const payments = await this.getPayments();
    if (payments.length === 0) {
      await this.savePayments([
        {
          id: 'PAY-001',
          customer: 'ABC Logistics',
          amount: 25500,
          date: '2026-09-14',
          status: 'paid',
        },
        {
          id: 'PAY-002',
          customer: 'XYZ Traders',
          amount: 17000,
          date: '2026-08-20',
          status: 'paid',
        },
        {
          id: 'PAY-003',
          customer: 'XYZ Traders',
          amount: 15500,
          date: '2026-09-16',
          status: 'pending',
        },
      ]);
    }

    const bids = await this.getBids();
    if (bids.length === 0) {
      await this.saveBids([
        {
          id: 'BD-001',
          loadId: 'LD-003',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
          amount: 320,
          truckType: 'Box - 2 Axle',
          trucks: 2,
          etaDays: 3,
          message:
            'Box trucks available at Mussafah yard; can load same day as scheduled.',
          status: 'pending',
          createdAt: '2026-08-22T10:30:00.000Z',
        },
        {
          id: 'BD-002',
          loadId: 'LD-001',
          transporterId: 'TP-001',
          transporterName: 'Mussafah Transport LLC',
          amount: 320,
          truckType: 'Flatbed 2 Axle-12M',
          trucks: 3,
          etaDays: 6,
          message: 'Flatbeds staged at Abu Dhabi yard, ready for border run.',
          status: 'pending',
          createdAt: '2026-08-25T09:20:00.000Z',
        },
      ]);
    }

    const invoices = await this.getInvoices();
    if (invoices.length === 0) {
      await this.saveInvoices([
        {
          id: 'INV-0001',
          orderId: 'ORD-001',
          customerId: 'CU-001',
          customerName: 'ABC Logistics',
          amount: 25500,
          status: 'paid',
          dueDate: '2026-09-20',
          createdAt: '2026-09-10',
          paidAt: '2026-09-14',
          subtotal: 24285.71,
          vatPercent: 5,
          vatAmount: 1214.29,
          totalAmount: 25500,
          sellerTrn: '100234567800003',
          buyerTrn: '100987654300003',
          isTaxInvoice: true,
          items: [
            { description: 'Transportation Mussafah Industrial Area, Abu Dhabi to Jebel Ali, Dubai', quantity: 1, rate: 24285.71, amount: 24285.71 }
          ]
        },
        {
          id: 'INV-0002',
          orderId: 'ORD-002',
          customerId: 'CU-002',
          customerName: 'XYZ Traders',
          amount: 15500,
          status: 'pending',
          dueDate: '2026-09-25',
          subtotal: 14761.9,
          vatPercent: 5,
          vatAmount: 738.1,
          totalAmount: 15500,
          sellerTrn: '100234567800003',
          buyerTrn: '100456789000003',
          isTaxInvoice: true,
          createdAt: '2026-09-12',
          items: [
            { description: 'Transportation Mussafah Industrial Area, Abu Dhabi to Mussafah Industrial Area, Abu Dhabi', quantity: 1, rate: 14761.9, amount: 14761.9 }
          ]
        }
      ]);
    }

    const ledger = await this.getLedger();
    if (ledger.length === 0) {
      await this.saveLedger([
        {
          id: 'LED-0001',
          type: 'credit',
          description: 'Payment received from ABC Logistics',
          amount: 25500,
          date: '2026-09-14',
          reference: 'PAY-001',
          entityId: 'ORD-001',
          entityType: 'order',
          balance: 25500
        },
        {
          id: 'LED-0002',
          type: 'credit',
          description: 'Payment received from XYZ Traders',
          amount: 17000,
          date: '2026-08-20',
          reference: 'PAY-002',
          entityId: 'ORD-004',
          entityType: 'order',
          balance: 42500
        },
        {
          id: 'LED-0003',
          type: 'debit',
          description: 'Driver payment - Ali Raza',
          amount: 5100,
          date: '2026-09-13',
          reference: 'TR-001',
          entityId: 'TR-001',
          entityType: 'expense',
          balance: 37400
        }
      ]);
    }

    const notifications = await this.getNotifications();
    if (notifications.length === 0) {
      await this.saveNotifications([
        {
          id: 'NOT-001',
          userId: 'admin',
          userRole: 'admin',
          title: 'New Load Posted',
          message: 'Customer ABC Logistics posted a new load from Mussafah Industrial Area, Abu Dhabi to Jebel Ali, Dubai',
          type: 'info',
          entityType: 'load',
          entityId: 'LD-003',
          isRead: false,
          createdAt: '2026-08-22T09:30:00.000Z',
          action: 'view_load'
        },
        {
          id: 'NOT-002',
          userId: 'CU-001',
          userRole: 'customer',
          title: 'Bid Received',
          message: 'Mussafah Transport LLC submitted a bid for your load',
          type: 'success',
          entityType: 'bid',
          entityId: 'BD-001',
          isRead: false,
          createdAt: '2026-08-22T10:35:00.000Z',
          action: 'view_bid'
        },
        {
          id: 'NOT-003',
          userId: 'DR-001',
          userRole: 'driver',
          title: 'New Assignment',
          message: 'You have been assigned to order ORD-003',
          type: 'info',
          entityType: 'order',
          entityId: 'ORD-003',
          isRead: false,
          createdAt: '2026-09-25T08:10:00.000Z',
          action: 'view_order'
        }
      ]);
    }

    const documents = await this.getDocuments();
    if (documents.length === 0) {
      const in20 = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const in75 = new Date(Date.now() + 75 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const in200 = new Date(Date.now() + 200 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await this.saveDocuments([
        {
          id: 'DOC-001',
          entityType: 'vehicle',
          entityId: 'VH-001',
          type: 'Mulkiya / Vehicle Registration',
          docType: 'mulkiya',
          fileName: 'vehicle_reg_AD1024.pdf',
          uri: 'mock://vehicle_reg_AD1024.pdf',
          sizeKb: 245,
          uploadedAt: '2026-08-01T10:00:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2025-08-01',
          expiryDate: in20,
          verificationStatus: 'verified',
          verifiedBy: 'AU-001',
          verifiedAt: '2026-08-02T09:00:00.000Z',
        },
        {
          id: 'DOC-002',
          entityType: 'driver',
          entityId: 'DR-001',
          type: 'Driving License',
          docType: 'driving_license',
          fileName: 'driver_license_ali.pdf',
          uri: 'mock://driver_license_ali.pdf',
          sizeKb: 180,
          uploadedAt: '2026-08-01T10:15:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2024-06-15',
          expiryDate: pastDate,
          verificationStatus: 'verified',
          verifiedBy: 'AU-001',
          verifiedAt: '2026-08-02T09:05:00.000Z',
        },
        {
          id: 'DOC-003',
          entityType: 'transporter',
          entityId: 'TP-001',
          type: 'Trade License',
          docType: 'trade_license',
          fileName: 'musaffah_transport_trade_license.pdf',
          uri: 'mock://musaffah_transport_trade_license.pdf',
          sizeKb: 310,
          uploadedAt: '2026-08-05T08:30:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2025-01-10',
          expiryDate: in75,
          verificationStatus: 'pending',
        },
        {
          id: 'DOC-004',
          entityType: 'driver',
          entityId: 'DR-001',
          type: 'Emirates ID',
          docType: 'emirates_id',
          fileName: 'emirates_id_ali_raza.jpg',
          uri: 'mock://emirates_id_ali_raza.jpg',
          sizeKb: 120,
          uploadedAt: '2026-08-10T14:00:00.000Z',
          uploadedBy: 'admin',
          verificationStatus: 'rejected',
          rejectionReason: 'Photo is blurred, please re-upload a clear scan.',
        },
        // UAE compliance sample: papers spread across expired / expiring / valid.
        {
          id: 'DOC-005',
          entityType: 'vehicle',
          entityId: 'VH-003',
          type: 'Insurance Policy',
          docType: 'insurance',
          fileName: 'insurance_VH003_2026.pdf',
          uri: 'mock://insurance_VH003_2026.pdf',
          sizeKb: 275,
          uploadedAt: '2026-08-12T09:20:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2025-09-01',
          expiryDate: in20,
          verificationStatus: 'verified',
          verifiedBy: 'AU-001',
          verifiedAt: '2026-08-13T08:00:00.000Z',
        },
        {
          id: 'DOC-006',
          entityType: 'driver',
          entityId: 'DR-003',
          type: 'Emirates ID',
          docType: 'emirates_id',
          fileName: 'emirates_id_ahmed_ali.jpg',
          uri: 'mock://emirates_id_ahmed_ali.jpg',
          sizeKb: 132,
          uploadedAt: '2026-08-14T11:05:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2024-05-20',
          expiryDate: pastDate,
          verificationStatus: 'pending',
        },
        {
          id: 'DOC-007',
          entityType: 'vehicle',
          entityId: 'VH-004',
          type: 'Mulkiya / Vehicle Registration',
          docType: 'mulkiya',
          fileName: 'mulkiya_AD7719.pdf',
          uri: 'mock://mulkiya_AD7719.pdf',
          sizeKb: 210,
          uploadedAt: '2026-08-16T07:45:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2024-11-02',
          expiryDate: in200,
          verificationStatus: 'verified',
          verifiedBy: 'AU-001',
          verifiedAt: '2026-08-17T09:30:00.000Z',
        },
        {
          id: 'DOC-008',
          entityType: 'transporter',
          entityId: 'TP-002',
          type: 'Site Access / HSE Pass',
          docType: 'site_access_hse',
          fileName: 'jebel_ali_hse_pass_2026.pdf',
          uri: 'mock://jebel_ali_hse_pass_2026.pdf',
          sizeKb: 160,
          uploadedAt: '2026-08-18T13:10:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2026-01-05',
          expiryDate: pastDate,
          verificationStatus: 'rejected',
          rejectionReason: 'HSE pass expired — renew with the terminal and re-upload.',
        },
        {
          id: 'DOC-009',
          entityType: 'driver',
          entityId: 'DR-004',
          type: 'Driving License',
          docType: 'driving_license',
          fileName: 'driving_license_rashid.jpg',
          uri: 'mock://driving_license_rashid.jpg',
          sizeKb: 148,
          uploadedAt: '2026-08-20T10:00:00.000Z',
          uploadedBy: 'admin',
          issueDate: '2024-09-30',
          expiryDate: in20,
          verificationStatus: 'pending',
        },
      ]);
    }

    const complaints = await this.getComplaints();
    if (complaints.length === 0) {
      await this.saveComplaints([
        {
          id: 'CPL-0001',
          category: 'complaint',
          raisedByRole: 'customer',
          raisedById: 'CU-002',
          raisedByName: 'XYZ Traders',
          againstType: 'order',
          againstId: 'ORD-002',
          againstName: 'ORD-002',
          subject: 'Delivery is two hours late',
          description:
            'Our consignment from Mussafah Industrial Area, Abu Dhabi to Mussafah Industrial Area, Abu Dhabi was promised in 2 hours but has not arrived yet. Please advise the revised ETA.',
          priority: 'high',
          status: 'open',
          createdAt: '2026-09-24T09:15:00.000Z',
          messages: [
            {
              id: 'MSG-1',
              author: 'XYZ Traders',
              authorRole: 'customer',
              message: 'Please share the revised delivery time.',
              at: '2026-09-24T09:16:00.000Z',
            },
          ],
          statusHistory: [{ status: 'open', at: '2026-09-24T09:15:00.000Z' }],
        },
        {
          id: 'CPL-0002',
          category: 'dispute',
          raisedByRole: 'transporter',
          raisedById: 'TP-001',
          raisedByName: 'Mussafah Transport LLC',
          againstType: 'order',
          againstId: 'ORD-004',
          againstName: 'ORD-004',
          subject: 'Detention charges not reimbursed',
          description:
            'Truck waited 9 hours at the delivery point. Detention charges agreed with the customer were never paid.',
          priority: 'medium',
          status: 'in-progress',
          assignedTo: 'AU-001',
          assignedToName: 'Platform Owner',
          createdAt: '2026-08-20T11:40:00.000Z',
          messages: [
            {
              id: 'MSG-2',
              author: 'Platform Owner',
              authorRole: 'admin',
              message: 'We are reviewing the trip logs and will revert within 48 hours.',
              at: '2026-08-21T10:00:00.000Z',
            },
          ],
          statusHistory: [
            { status: 'open', at: '2026-08-20T11:40:00.000Z' },
            { status: 'in-progress', at: '2026-08-21T10:00:00.000Z' },
          ],
        },
        {
          id: 'CPL-0003',
          category: 'ticket',
          raisedByRole: 'admin',
          raisedByName: 'Platform Owner',
          subject: 'Add export option for monthly invoice report',
          description: 'Accounting needs the monthly invoice report exported for reconciliation.',
          priority: 'low',
          status: 'resolved',
          resolution: 'Export is available from Reports using the share button.',
          createdAt: '2026-08-12T08:00:00.000Z',
          statusHistory: [
            { status: 'open', at: '2026-08-12T08:00:00.000Z' },
            { status: 'resolved', at: '2026-08-15T15:30:00.000Z' },
          ],
        },
      ]);
    }

    const users = await this.getUsers();
    if (users.length === 0) {
      await this.saveUsers([
        {
          id: 'AU-001',
          name: 'Platform Owner',
          email: 'admin@company.com',
          phone: '+971 2 555 1234',
          role: 'owner',
          status: 'active',
          permissions: ['*'],
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'AU-002',
          name: 'Ops Manager',
          email: 'ops@company.com',
          phone: '+971 2 555 9876',
          role: 'manager',
          status: 'active',
          permissions: [
            'dashboard.view',
            'operations.view',
            'loads.view',
            'loads.edit',
            'orders.view',
            'orders.edit',
            'drivers.view',
            'transporters.view',
            'customers.view',
            'documents.view',
            'support.view',
            'support.edit',
          ],
          createdAt: '2026-02-15T00:00:00.000Z',
        },
      ]);
    }
  }
}

export const dataRepository = new DataRepository();