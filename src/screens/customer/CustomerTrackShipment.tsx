import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Order, Trip } from '../../types/data';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';
import { RouteLine, InfoRow } from './customerWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';
import {
  effectiveWorkflowStatus,
  findTripForOrder,
  loadCustomerSnapshot,
} from '../../services/customerService';
import { ORDER_STATUS_FLOW } from '../../constants/orderStatus';

type TrackProps = NativeStackScreenProps<
  CustomerStackParamList,
  'CustomerTrackShipment'
>;

const CustomerTrackShipment: React.FC<TrackProps> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<Order | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const snap = await loadCustomerSnapshot(user);
    const found = snap.orders.find(o => o.id === route.params.orderId) ?? null;
    setOrder(found);
    setTrip(found ? (findTripForOrder(snap.trips, found) ?? null) : null);
  }, [user, route.params.orderId]);

  useEffect(() => {
    fetchData()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [fetchData]);

  if (loading) {
    return (
      <View style={[styles.flex, styles.centerWrap, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <LoadingState message="Loading shipment…" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <EmptyState
          icon="warning"
          title="Shipment not found"
          message="This order may belong to another account or was removed."
          action={
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Go back</Text>
            </TouchableOpacity>
          }
        />
      </View>
    );
  }

  const workflow = effectiveWorkflowStatus(order);
  const cancelled = workflow === 'Cancelled';
  const currentIdx = ORDER_STATUS_FLOW.indexOf(
    workflow as (typeof ORDER_STATUS_FLOW)[number]
  );
  const progressPct = Math.min(
    100,
    Math.max(0, order.progressPct ?? trip?.progressPct ?? (currentIdx >= 0 ? Math.round(((currentIdx + 1) / ORDER_STATUS_FLOW.length) * 100) : 0))
  );
  const eta = order.eta ?? trip?.eta;
  const distanceKm = order.distanceKm ?? trip?.distanceKm;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Icon name="back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Track Shipment</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
            {order.id} · booked {order.orderDate}
          </Text>
        </View>
        <StatusBadge status={workflow} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Route summary */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <RouteLine origin={order.pickup} destination={order.delivery} />
          {(order.vehicleNumber || order.driverName) && (
            <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
              {[order.vehicleNumber, order.driverName].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>

        {/* Map placeholder — clearly separated until a real map service is connected */}
        <View style={[styles.mapCard, { backgroundColor: colors.primary }]}>
          <View style={styles.mapRouteArea}>
            <View style={styles.mapPinColumn}>
              <View style={[styles.mapPinStart, { backgroundColor: colors.success }]} />
              <View style={styles.mapDash} />
              <View style={[styles.mapTruckBadge, { backgroundColor: colors.accent }]}>
                <Icon name="vehicle" size={16} color="#FFFFFF" />
              </View>
              <View style={styles.mapDash} />
              <View style={[styles.mapPinEnd, { backgroundColor: colors.error }]} />
            </View>
            <View style={styles.mapPinLabels}>
              <Text style={styles.mapPinText}>{order.pickup}</Text>
              <Text style={[styles.mapPinText, styles.mapPinTextEnd]} numberOfLines={2}>
                {order.delivery}
              </Text>
            </View>
          </View>
          <Text style={styles.mapCaption}>
            Live GPS map will appear here once tracking is enabled
          </Text>
        </View>

        {/* Progress + ETA */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {cancelled ? (
            <Text style={{ color: colors.error, fontWeight: '700', fontSize: 14 }}>
              This order was cancelled.
            </Text>
          ) : (
            <>
              <View style={styles.progressHeaderRow}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>Trip Progress</Text>
                <Text style={[styles.progressPct, { color: colors.accent }]}>{progressPct}%</Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: colors.background }]}>
                <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: colors.accent }]} />
              </View>
              <View style={styles.etaRow}>
                <Icon name="time" size={15} color={colors.textSecondary} />
                <Text style={[styles.etaText, { color: colors.textSecondary }]}>
                  {eta ? `ETA · ${eta}` : 'ETA will be confirmed by operations'}
                </Text>
                {distanceKm != null && (
                  <Text style={[styles.distanceText, { color: colors.primary }]}>
                    {distanceKm} km
                  </Text>
                )}
              </View>
            </>
          )}
        </View>

        {/* Shipment details */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Shipment Details</Text>
          <InfoRow iconName="vehicle-outline" label="Vehicle" value={order.vehicleNumber ?? 'To be assigned'} />
          <InfoRow iconName="driver-outline" label="Driver" value={order.driverName ?? 'To be assigned'} />
          <InfoRow iconName="location" label="Pickup" value={order.pickup} />
          <InfoRow iconName="location" label="Destination" value={order.delivery} />
          <InfoRow iconName="package" label="Cargo" value={`${order.cargo}${order.quantity ? ` · ${order.quantity}` : ''}`} />
        </View>

        {/* Workflow timeline */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Shipment Timeline</Text>
          {cancelled ? (
            <Text style={[styles.cancelledNote, { color: colors.error }]}>
              The order was cancelled — no further status updates.
            </Text>
          ) : (
            ORDER_STATUS_FLOW.map((step, idx) => {
              const entry = order.statusHistory?.find(h => h.status === step);
              const done = idx < currentIdx || !!entry;
              const current = idx === currentIdx && !entry;
              const isLast = idx === ORDER_STATUS_FLOW.length - 1;
              return (
                <View style={styles.tlRow} key={step}>
                  <View style={styles.tlRail}>
                    <View
                      style={[
                        styles.tlDot,
                        { borderColor: colors.border },
                        done && { backgroundColor: colors.success, borderColor: colors.success },
                        current && { backgroundColor: colors.accent, borderColor: colors.accent },
                      ]}
                    >
                      {done && !current && (
                        <Icon name="check" size={10} color="#FFFFFF" />
                      )}
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.tlLine,
                          { backgroundColor: colors.border },
                          idx + 1 <= currentIdx && { backgroundColor: colors.success },
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.tlTexts}>
                    <Text
                      style={[
                        styles.tlStep,
                        { color: colors.textMuted },
                        done && { color: colors.text },
                        current && { color: colors.accent },
                      ]}
                    >
                      {step}
                      {current ? '  •' : ''}
                    </Text>
                    {!!entry?.at && (
                      <Text style={[styles.tlTime, { color: colors.textSecondary }]}>
                        {entry.at}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default CustomerTrackShipment;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  centerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  routeMeta: {
    fontSize: 13,
    marginTop: 4,
  },
  mapCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  mapRouteArea: {
    flexDirection: 'row',
    minHeight: 160,
  },
  mapPinColumn: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  mapDash: {
    flex: 1,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
    marginVertical: 6,
    borderRadius: 2,
  },
  mapTruckBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  mapPinStart: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  mapPinEnd: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  mapPinLabels: {
    flex: 1,
    justifyContent: 'space-between',
    marginLeft: 14,
    paddingVertical: 4,
  },
  mapPinText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  mapPinTextEnd: {
    textAlign: 'right',
  },
  mapCaption: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 16,
    fontStyle: 'italic',
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressPct: {
    fontSize: 16,
    fontWeight: '800',
  },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  etaText: {
    fontSize: 13,
    flex: 1,
  },
  distanceText: {
    fontSize: 13,
    fontWeight: '800',
  },
  cancelledNote: {
    fontSize: 14,
    fontWeight: '700',
  },
  tlRow: {
    flexDirection: 'row',
  },
  tlRail: {
    width: 28,
    alignItems: 'center',
  },
  tlDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  tlLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    marginVertical: 3,
  },
  tlTexts: {
    flex: 1,
    paddingBottom: 16,
    paddingLeft: 12,
  },
  tlStep: {
    fontSize: 14,
    fontWeight: '700',
  },
  tlTime: {
    fontSize: 12,
    marginTop: 2,
  },
});