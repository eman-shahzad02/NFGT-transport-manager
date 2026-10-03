import React, { useCallback, useMemo, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Customer, Order, Trip } from '../../types/data';
import { DriverStackParamList, DriverTabParamList } from '../../types/navigation';
import { dataRepository } from '../../services/dataRepository';
import {
  advanceOrderStep,
  currentStepIndex,
  DRIVER_STEPS,
  DriverStepDef,
  effectiveWorkflowStatus,
  loadDriverSnapshot,
  recordCheckIn,
  captureGpsPosition,
} from '../../services/driverService';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { EDDBadge } from '../../components/ui/EddBadge';
import ShareButton from '../../components/ui/ShareButton';
import { buildDriverTripShareText } from '../../utils/whatsappShare';
import { calculateEDD, formatVariance } from '../../utils/eta';
import {
  DriverScreenHeader,
  InfoRow,
  RouteLine,
  SectionHeader,
} from './driverWidgets';

/** Pick the most relevant ongoing assignment for the tab view. */
export function pickActiveAssignment(orders: Order[]): Order | null {
  const ongoing = orders.filter(
    o =>
      o.status !== 'completed' &&
      o.status !== 'cancelled' &&
      o.jobState !== 'rejected'
  );
  const rank = (o: Order): number =>
    (o.workflowStatus === 'Completed' || o.workflowStatus === 'Delivered'
      ? 0
      : o.jobState === 'accepted'
        ? 2
        : 1);
  ongoing.sort((a, b) => rank(b) - rank(a));
  return ongoing[0] ?? null;
}

/**
 * Active trip management.
 * Registered both as the "My Trip" tab and as a modal detail screen
 * (optional route param selects a specific order).
 */
const DriverActiveTrip: React.FC<{
  route?: { params?: { orderId?: string } };
  navigation?: CompositeScreenProps<
    BottomTabScreenProps<DriverTabParamList>,
    NativeStackScreenProps<DriverStackParamList>
  >['navigation'];
}> = ({ route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const navigation = useNavigation<
    CompositeScreenProps<
      BottomTabScreenProps<DriverTabParamList>,
      NativeStackScreenProps<DriverStackParamList>
    >['navigation']
  >();
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<Order | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState<'pickup' | 'dropoff' | null>(null);
  const [deliverVisible, setDeliverVisible] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await loadDriverSnapshot(user);
      const target =
        snapshot.orders.find(o => o.id === route?.params?.orderId) ??
        pickActiveAssignment(snapshot.orders);
      setOrder(target ?? null);
      if (!target) {
        setTrip(null);
        setCustomer(null);
        return;
      }
      setTrip(snapshot.trips.find(t => t.orderId === target.id) ?? null);
      const customers = await dataRepository.getCustomers();
      setCustomer(
        customers.find(
          c =>
            (target.customerId && c.id === target.customerId) ||
            c.name === target.customer
        ) ?? null
      );
    } catch (error) {
      console.error('Error loading active trip:', error);
    } finally {
      setLoading(false);
    }
  }, [user, route?.params?.orderId]);

  // Reload on focus so customer tracking stays in sync after actions.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const stepIdx = order ? currentStepIndex(order) : -1;
  const finished =
    !!order && effectiveWorkflowStatus(order) === 'Completed';
  const edd = useMemo(
    () => (order ? calculateEDD(order, trip) : null),
    [order, trip]
  );
  const nextStep: DriverStepDef | null =
    order && !finished && stepIdx < DRIVER_STEPS.length - 1
      ? DRIVER_STEPS[stepIdx + 1]
      : null;

  const handleAdvance = async () => {
    if (!order || !nextStep) return;
    if (nextStep.key === 'delivered') {
      setDeliverVisible(true);
      return;
    }
    setBusy(true);
    try {
      await advanceOrderStep(order, nextStep);
      await load();
    } catch (error) {
      console.error('Failed to update trip status:', error);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelivery = async () => {
    if (!order) return;
    setDeliverVisible(false);
    setBusy(true);
    try {
      await advanceOrderStep(order, DRIVER_STEPS[DRIVER_STEPS.length - 1]);
      await load();
    } catch (error) {
      console.error('Failed to complete delivery:', error);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async (type: 'pickup' | 'dropoff') => {
    if (!order) return;
    setLocating(type);
    try {
      const coords = await captureGpsPosition();
      await recordCheckIn(order.id, type, coords);
      await load();
    } catch (error) {
      console.error('Check-in failed:', error);
    } finally {
      setLocating(null);
    }
  };


  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <DriverScreenHeader title="Trips" subtitle="Active assignment" />
        <LoadingState message="Loading trip…" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <DriverScreenHeader title="Trips" subtitle="Active assignment" />
        <EmptyState
          icon="trips-outline"
          title="No active assignment"
          message="Once operations assigns you a job and you accept it in More → Jobs, the full trip management view appears here."
        />
      </View>
    );
  }

  const workflow = effectiveWorkflowStatus(order);
  const checkIns = trip?.checkIns ?? [];
  const pickupDone = checkIns.some(c => c.type === 'pickup');
  const dropoffDone = checkIns.some(c => c.type === 'dropoff');

  /** Timestamp recorded for a canonical workflow step (if reached). */
  const stepTime = (wfLabel: string): string | null => {
    const events = order.statusHistory?.filter(e => e.status === wfLabel);
    return events && events.length > 0
      ? events[events.length - 1].at
      : null;
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Trips"
        subtitle={`${order.id} · ${order.customer}`}
        rightAction={
          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() => navigation.navigate('DriverTripHistory')}
            accessibilityRole="button"
            accessibilityLabel="Open trip history"
          >
            <Text style={[styles.historyLink, { color: colors.primary }]}>History</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Status / progress */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statusRow}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {order.pickup} → {order.delivery}
            </Text>
            <StatusBadge status={workflow} />
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${order.progressPct ?? 0}%`, backgroundColor: colors.accent },
              ]}
            />
          </View>
          <View style={styles.progressMetaRow}>
            <Text style={[styles.progressMeta, { color: colors.textSecondary }]}>
              {order.progressPct ?? 0}% complete
            </Text>
            {trip?.distanceKm != null && (
              <Text style={[styles.progressMeta, { color: colors.textSecondary }]}>
                {trip.distanceKm} km
              </Text>
            )}
            {edd?.target && !finished && (
              <Text style={[styles.progressMeta, { color: colors.textSecondary }]}>
                EDD {edd.display}
              </Text>
            )}
            {edd?.target && !finished && edd.status !== 'Scheduled' && (
              <EDDBadge status={edd.status} detail={formatVariance(edd.varianceMinutes)} />
            )}
          </View>

          {nextStep ? (
            <PrimaryButton
              title={
                busy ? 'Updating…' : `Mark: ${nextStep.label}`
              }
              onPress={handleAdvance}
              disabled={busy}
              style={styles.advanceBtn}
            />
          ) : finished ? (
            <View style={[styles.doneBanner, { backgroundColor: `${colors.secondary}1A` }]}>
              <Icon name="check-circle" size={18} color={colors.secondary} />
              <Text style={[styles.doneBannerText, { color: colors.secondary }]}>
                Delivery completed{trip?.completedAt ? ` · ${trip.completedAt.slice(0, 10)}` : ''}
              </Text>
            </View>
          ) : null}

        <ShareButton
          text={buildDriverTripShareText(
            order,
            edd,
            customer?.name,
            customer?.phone
          )}
          label={`Share delivery ${order.id} on WhatsApp`}
        />
          <Text style={[styles.workflowNote, { color: colors.textMuted }]}>
            Status syncs to the customer's tracking screen instantly.
          </Text>
        </View>

        {/* Route */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <RouteLine pickup={order.pickup} delivery={order.delivery} />
        </View>

        {/* Workflow steps */}
        <SectionHeader title="Trip Progress" />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {DRIVER_STEPS.map((step, i) => {
            const done = i <= stepIdx || finished;
            const current = i === stepIdx + 1 && !finished;
            const time =
              stepTime(step.workflow) ??
              (step.extraWorkflow ? stepTime(step.extraWorkflow) : null);
            return (
              <View key={step.key} style={styles.stepRow}>
                <View style={styles.stepRail}>
                  <View
                    style={[
                      styles.stepDot,
                      {
                        borderColor: done
                          ? colors.secondary
                          : current
                            ? colors.accent
                            : colors.border,
                        backgroundColor: done ? colors.secondary : 'transparent',
                      },
                    ]}
                  >
                    {done && <Icon name="check" size={11} color="#FFFFFF" />}
                  </View>
                  {i < DRIVER_STEPS.length - 1 && (
                    <View
                      style={[
                        styles.stepLine,
                        {
                          backgroundColor:
                            i < stepIdx ? colors.secondary : colors.border,
                        },
                      ]}
                    />
                  )}
                </View>
                <View style={styles.stepTexts}>
                  <Text
                    style={[
                      styles.stepLabel,
                      {
                        color: done || current ? colors.text : colors.textMuted,
                      },
                    ]}
                  >
                    {step.label}
                    {current && ' · now'}
                  </Text>
                  <Text style={[styles.stepDesc, { color: colors.textSecondary }]}>
                    {time ?? step.description}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* GPS check-ins */}
        <SectionHeader title="GPS Check-In" />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.checkHint, { color: colors.textSecondary }]}>
            Log your arrival at each waypoint. Timestamp and GPS position are
            recorded on the trip.
          </Text>
          <View style={styles.checkBtnRow}>
            <TouchableOpacity
              style={[
                styles.checkBtn,
                {
                  backgroundColor: pickupDone
                    ? `${colors.secondary}1A`
                    : colors.background,
                  borderColor: pickupDone ? colors.secondary : colors.border,
                },
              ]}
              disabled={locating !== null}
              onPress={() => handleCheckIn('pickup')}
            >
              {locating === 'pickup' ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <>
                  <Icon
                    name="location"
                    size={17}
                    color={pickupDone ? colors.secondary : colors.primary}
                  />
                  <Text
                    style={[
                      styles.checkBtnText,
                      { color: pickupDone ? colors.secondary : colors.text },
                    ]}
                  >
                    {pickupDone ? 'Pickup ✓ logged' : 'Check In – Pickup'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.checkBtn,
                {
                  backgroundColor: dropoffDone
                    ? `${colors.secondary}1A`
                    : colors.background,
                  borderColor: dropoffDone ? colors.secondary : colors.border,
                },
              ]}
              disabled={locating !== null}
              onPress={() => handleCheckIn('dropoff')}
            >
              {locating === 'dropoff' ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <>
                  <Icon
                    name="location"
                    size={17}
                    color={dropoffDone ? colors.secondary : colors.primary}
                  />
                  <Text
                    style={[
                      styles.checkBtnText,
                      { color: dropoffDone ? colors.secondary : colors.text },
                    ]}
                  >
                    {dropoffDone ? 'Drop-off ✓ logged' : 'Check In – Drop-off'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {checkIns.map(ci => (
            <View key={ci.id} style={[styles.ciRow, { borderTopColor: colors.border }]}>
              <Icon name="history" size={15} color={colors.textMuted} />
              <Text style={[styles.ciType, { color: colors.text }]}>
                {ci.type === 'pickup' ? 'Pickup point' : 'Drop-off point'}
              </Text>
              <Text style={[styles.ciAt, { color: colors.textSecondary }]}>
                {ci.at}
              </Text>
            </View>
          ))}
          {checkIns.filter(ci => ci.coords).length > 0 && (
            <Text style={[styles.ciCoords, { color: colors.textMuted }]}>
              {checkIns
                .filter(ci => ci.coords)
                .map(
                  ci =>
                    `GPS ${ci.type}: ${ci.coords!.lat}, ${ci.coords!.lng}${
                      ci.accuracyM ? ` (±${ci.accuracyM}m)` : ''
                    }`
                )
                .join('\n')}
            </Text>
          )}
        </View>

        {/* Shipment details */}
        <SectionHeader title="Shipment Details" />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <InfoRow iconName="package" label="Cargo" value={order.cargo} />
          <InfoRow iconName="scale" label="Quantity" value={order.quantity} />
          <InfoRow iconName="calendar" label="Order Date" value={order.orderDate} />
          <InfoRow
            iconName="receipt"
            label="Order Value"
            value={formatCurrency(order.amount)}
            valueColor={colors.primary}
          />
        </View>

        {/* Customer & vehicle */}
        <SectionHeader title="Contact & Vehicle" />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <InfoRow iconName="customers" label="Customer" value={customer?.name ?? order.customer} />
          {customer?.phone && (
            <TouchableOpacity
              style={[styles.callRow, { borderTopColor: colors.border }]}
              onPress={() => Linking.openURL(`tel:${customer.phone}`)}
              accessibilityRole="button"
              accessibilityLabel={`Call customer ${customer.name}`}
            >
              <Icon name="phone" size={17} color={colors.primary} />
              <Text style={[styles.infoLabelLike, { color: colors.text }]}>
                Call {customer.name}
              </Text>
              <Text style={[styles.callValue, { color: colors.primary }]}>
                {customer.phone}
              </Text>
            </TouchableOpacity>
          )}
          {customer?.address && (
            <InfoRow iconName="location" label="Customer Base" value={customer.address} />
          )}
          <InfoRow
            iconName="vehicle"
            label="Vehicle"
            value={trip?.vehicle ?? order.vehicleNumber}
          />
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <ConfirmModal
        visible={deliverVisible}
        title="Confirm delivery?"
        message="This marks the shipment as Delivered and Completed for the customer, records your earnings for this trip, and cannot be undone."
        confirmText="Confirm Delivery"
        type="info"
        onConfirm={confirmDelivery}
        onCancel={() => setDeliverVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(127,127,127,0.18)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  progressMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  advanceBtn: {
    marginTop: 14,
  },
  doneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 14,
  },
  doneBannerText: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  workflowNote: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
  },
  stepRow: {
    flexDirection: 'row',
  },
  stepRail: {
    width: 26,
    alignItems: 'center',
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    marginVertical: 2,
  },
  stepTexts: {
    flex: 1,
    paddingBottom: 14,
    paddingLeft: 10,
  },
  stepLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  stepDesc: {
    fontSize: 11.5,
    marginTop: 1,
  },
  checkHint: {
    fontSize: 12.5,
    marginBottom: 12,
  },
  checkBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  checkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderRadius: 11,
    paddingVertical: 12,
    minHeight: 46,
  },
  checkBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  ciRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingVertical: 10,
    marginTop: 10,
  },
  ciType: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  ciAt: {
    fontSize: 12,
  },
  ciCoords: {
    fontSize: 11,
    marginTop: 6,
    lineHeight: 16,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 11,
  },
  historyLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  infoLabelLike: {
    flex: 1,
    fontSize: 14,
    marginLeft: 12,
  },
  callValue: {
    fontSize: 14,
    fontWeight: '700',
  },
});

export default DriverActiveTrip;





