import { dataRepository } from './dataRepository';
import { Driver, Order, Rating, Transporter } from '../types/data';
import { User } from '../types/user';

/**
 * Order-based delivery ratings module.
 *
 * A rating is left against a COMPLETED order and points at the parties that
 * actually fulfilled it: the assigned driver and the fulfilling transporter.
 * Like recoveryService / equipmentService / quotationService, every read and
 * write goes through the shared AsyncStorage repository - no second storage
 * system and no network call.
 *
 * Out of scope on purpose: Car Recovery, Equipment Rental and Quotation / RFQ
 * keep their own flows and are untouched by this service.
 */

export type RatedEntityType = Rating['ratedEntityType'];

export const MAX_STARS = 5;

/** Human label for the party a rating points at. */
export const RATED_ENTITY_LABELS: Record<RatedEntityType, string> = {
  driver: 'Driver',
  transporter: 'Transporter',
};

/** Human label for who left the rating. */
export const RATER_ROLE_LABELS: Record<Rating['raterRole'], string> = {
  customer: 'Customer',
  transporter: 'Transporter',
  admin: 'Operations',
};

export function ratedEntityLabel(entityType: RatedEntityType): string {
  return RATED_ENTITY_LABELS[entityType];
}

/** Clamp + round so a bad input can never poison an average. */
function normalizeStars(stars: number): number {
  return Math.min(MAX_STARS, Math.max(1, Math.round(stars)));
}

/**
 * Ratings are a customer-facing flow: only a completed order can be rated.
 *
 * Deliberately NOT a type predicate: callers already hold a real `Order`, so
 * narrowing to `never` in the failure branch would break the error messages.
 */
export function isRateableOrder(order: Order | null | undefined): boolean {
  return !!order && order.status === 'completed';
}

/** Session user id for the role being used (CU-### / DR-### / TP-###). */
function raterEntityId(user: User): string | undefined {
  if (user.role === 'customer') return user.customerId;
  if (user.role === 'driver') return user.driverId;
  if (user.role === 'transporter') return user.transporterId;
  return undefined;
}

/**
 * Narrow the session role to the roles allowed on a `Rating`.
 *
 * `Rating.raterRole` intentionally excludes 'driver': drivers are rated BY
 * the customer / operations / the transporter, they do not rate deliveries.
 */
function raterRoleFor(user: User): Rating['raterRole'] {
  if (user.role === 'driver') {
    throw new Error('Drivers cannot rate a delivery.');
  }
  return user.role;
}

/* ------------------------------------------------------------------ */
/* Rated parties on an order                                          */
/* ------------------------------------------------------------------ */

/** The driver + transporter a rating for `order` would point at. */
export interface OrderRatedEntities {
  driver: Driver | null;
  transporter: Transporter | null;
}

/**
 * Resolve the parties linked to an order.
 *
 * An order carries `assignedDriverId` / `transporterId` from the admin
 * lifecycle, but older records (including the seed data) only stamped the
 * driver NAME. Both are resolved here so a legacy order stays rateable; a
 * party is only returned when it matches a stored entity.
 */
export async function resolveOrderRatedEntities(
  order: Order
): Promise<OrderRatedEntities> {
  const [drivers, transporters] = await Promise.all([
    dataRepository.getDrivers(),
    dataRepository.getTransporters(),
  ]);

  const driver =
    (order.assignedDriverId
      ? drivers.find(item => item.id === order.assignedDriverId)
      : undefined) ??
    (order.driverName ? drivers.find(item => item.name === order.driverName) : undefined) ??
    null;

  const transporter =
    (order.transporterId
      ? transporters.find(item => item.id === order.transporterId)
      : undefined) ??
    (order.transporterName
      ? transporters.find(item => item.name === order.transporterName)
      : undefined) ??
    null;

  return { driver, transporter };
}

/* ------------------------------------------------------------------ */
/* Rating an order                                                    */
/* ------------------------------------------------------------------ */

/**
 * A rater may only rate an order once, and only after delivery is complete.
 *
 * Duplicate guard: an existing rating from the same rater role on the same
 * order blocks a second submission. That is what flips the customer widget
 * from the form to the read-only view, with no extra screen state.
 */
export async function canRate(
  orderId: string,
  raterRole: Rating['raterRole']
): Promise<boolean> {
  const [orders, ratings] = await Promise.all([
    dataRepository.getOrders(),
    dataRepository.getRatings(),
  ]);
  const order = orders.find(item => item.id === orderId);
  if (!isRateableOrder(order)) return false;
  return !ratings.some(rating => rating.orderId === orderId && rating.raterRole === raterRole);
}

/** Rating this rater already left on an order (if any). */
export async function getExistingRating(
  orderId: string,
  raterRole: Rating['raterRole']
): Promise<Rating | null> {
  const ratings = await dataRepository.getRatings();
  return (
    ratings.find(rating => rating.orderId === orderId && rating.raterRole === raterRole) ?? null
  );
}

/** Every rating this rater left on an order (driver and transporter alike). */
export async function getRaterRatingsForOrder(
  orderId: string,
  raterRole: Rating['raterRole']
): Promise<Rating[]> {
  const ratings = await dataRepository.getRatings();
  return ratings.filter(rating => rating.orderId === orderId && rating.raterRole === raterRole);
}

/**
 * Per-entity twin of {@link canRate}.
 *
 * `canRate` is order-level (it answers "may this rater engage with this
 * order at all"); this one answers "may this rater still rate THIS party",
 * which is what keeps the driver's and the transporter's widgets independent.
 */
export async function canRateEntity(
  orderId: string,
  raterRole: Rating['raterRole'],
  entityType: RatedEntityType
): Promise<boolean> {
  const orders = await dataRepository.getOrders();
  if (!isRateableOrder(orders.find(item => item.id === orderId) ?? null)) return false;
  const mine = await getRaterRatingsForOrder(orderId, raterRole);
  return !mine.some(rating => rating.ratedEntityType === entityType);
}

export interface SubmitRatingInput {
  stars: number;
  comment?: string;
  /**
   * Restrict the rating to one party. Omit it to rate every party linked to
   * the order (one record for the driver, one for the transporter).
   */
  ratedEntityType?: RatedEntityType;
}

/**
 * File the rating(s) for one completed order and notify the rated parties.
 *
 * Duplicate guard is PER ENTITY, not per order: an order often has both a
 * driver and a transporter, so the customer can rate each of them separately
 * but can never overwrite one of their own earlier ratings. Returns the
 * created records so the caller can swap its form for the read-only view.
 */
export async function submitRating(
  user: User,
  order: Order,
  input: SubmitRatingInput
): Promise<Rating[]> {
  const raterRole = raterRoleFor(user);
  if (!isRateableOrder(order)) {
    throw new Error(`Order ${order.id} is not completed yet, so it cannot be rated.`);
  }

  const { driver, transporter } = await resolveOrderRatedEntities(order);
  const linked: { type: RatedEntityType; id: string; name: string }[] = [];
  if (driver) linked.push({ type: 'driver', id: driver.id, name: driver.name });
  if (transporter) {
    linked.push({ type: 'transporter', id: transporter.id, name: transporter.name });
  }

  const wanted = input.ratedEntityType
    ? linked.filter(target => target.type === input.ratedEntityType)
    : linked;
  if (wanted.length === 0) {
    throw new Error(`Order ${order.id} has no driver or transporter to rate.`);
  }

  const stored = await dataRepository.getRatings();
  const alreadyRated = (target: { type: RatedEntityType; id: string }) =>
    stored.some(
      rating =>
        rating.orderId === order.id &&
        rating.raterRole === raterRole &&
        rating.ratedEntityType === target.type &&
        rating.ratedEntityId === target.id
    );
  const targets = wanted.filter(target => !alreadyRated(target));
  if (targets.length === 0) {
    throw new Error(`You have already rated this delivery.`);
  }

  const stars = normalizeStars(input.stars);
  const comment = input.comment?.trim();
  const createdAt = new Date().toISOString();
  const raterId = raterEntityId(user);

  const created: Rating[] = [];
  for (const target of selected) {
    const rating = await dataRepository.addRating({
      orderId: order.id,
      raterRole,
      ...(raterId ? { raterId } : {}),
      raterName: user.name,
      ratedEntityType: target.type,
      ratedEntityId: target.id,
      ratedEntityName: target.name,
      stars,
      ...(comment ? { comment } : {}),
      createdAt,
    });
    created.push(rating);
  }

  await Promise.all(
    created.map(rating =>
      dataRepository.addNotification({
        userId: rating.ratedEntityId,
        userRole: rating.ratedEntityType,
        title: `New ${ratedEntityLabel(rating.ratedEntityType).toLowerCase()} rating`,
        message: `${rating.orderId} · ${rating.raterName} gave you ${rating.stars} / ${MAX_STARS}${
          rating.comment ? `: ${rating.comment}` : '.'
        }`,
        type: 'info',
        entityType: 'rating',
        entityId: rating.id,
        isRead: false,
        createdAt,
      })
    )
  );

  return created;
}
/* ------------------------------------------------------------------ */
/* Reading ratings                                                    */
/* ------------------------------------------------------------------ */

/** Aggregate for one driver or transporter, used by the ratings screens. */
export interface EntityRatingSummary {
  /** Mean stars, rounded to one decimal. 0 when the entity has no ratings. */
  average: number;
  /** Total number of ratings received. */
  count: number;
  /** How many ratings carried each star value (1 -> 5). */
  breakdown: Record<number, number>;
}

function emptyBreakdown(): Record<number, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

/** Average stars (1 dp), total count and per-star breakdown for one entity. */
export async function getEntityRatingSummary(
  entityId: string,
  entityType: RatedEntityType
): Promise<EntityRatingSummary> {
  const ratings = await getRatingsForEntity(entityId, entityType);
  const breakdown = emptyBreakdown();
  ratings.forEach(rating => {
    const stars = normalizeStars(rating.stars);
    breakdown[stars] = (breakdown[stars] ?? 0) + 1;
  });
  if (ratings.length === 0) return { average: 0, count: 0, breakdown };
  const total = ratings.reduce((sum, rating) => sum + normalizeStars(rating.stars), 0);
  return {
    average: Math.round((total / ratings.length) * 10) / 10,
    count: ratings.length,
    breakdown,
  };
}

/** Every rating for one entity, newest first (comments included). */
export async function getRatingsForEntity(
  entityId: string,
  entityType: RatedEntityType
): Promise<Rating[]> {
  const ratings = await dataRepository.getRatings();
  return ratings
    .filter(rating => rating.ratedEntityId === entityId && rating.ratedEntityType === entityType)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Every rating in the store, newest first (admin overview). */
export async function loadAllRatings(): Promise<Rating[]> {
  const ratings = await dataRepository.getRatings();
  return ratings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}