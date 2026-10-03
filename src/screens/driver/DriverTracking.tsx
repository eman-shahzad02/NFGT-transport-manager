import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  DriverStackParamList,
  DriverTabParamList,
} from '../../types/navigation';
import { Order, Trip } from '../../types/data';
import {
  DriverSnapshot,
  loadDriverSnapshot,
} from '../../services/driverService';
import { networkService } from '../../services/network';
import { pickActiveAssignment } from './DriverActiveTrip';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import AlertBanner from '../../components/ui/AlertBanner';
import OfflineBanner from '../../components/ui/OfflineBanner';
import MapRouteView from '../../components/ui/MapRouteView';
import { calculateEDD } from '../../utils/eta';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import { DriverScreenHeader } from './driverWidgets';

type TrackingProps = CompositeScreenProps<
  BottomTabScreenProps<DriverTabParamList, 'DriverTracking'>,
  NativeStackScreenProps<DriverStackParamList>
>;

/**
 * Driver Tracking tab.
 *
 * Shows the driver's current active trip using the same route/progress
 * visualisation as the transporter panel (MapRouteView), driven by REAL
 * trip data: workflow progress, GPS check-ins recorded from the Trips tab
 * and the order ETA. NFGT does not stream live GPS — locations are captured
 * at check-in time — and the info banner states this explicitly.
 */
const DriverTracking: React.FC<TrackingProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<DriverSnapshot | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setSnapshot(await loadDriverSnapshot(user));
    } catch (error) {
      console.error('Error loading tracking:', error);
    } finally {
      setLoading(false);
    }
    networkService.isConnected().then(setOffline).catch(() => undefined);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // HOOK ORDER: every hook above every early return below. `order`/`trip` are
  // derived here (NOT after the guard) because the hook needs them, and they
  // are null-safe against `snapshot` still being null on the first render.
  const order: Order | null = pickActiveAssignment(snapshot?.orders ?? []);
  const trip: Trip | null = order
    ? snapshot?.trips.find(t => t.orderId === order.id) ?? null
    : null;
  const checkIns = trip?.checkIns ?? [];
  const lastCoords =
    [...checkIns].reverse().find(c => c.coords)?.coords ?? null;
  const edd = useMemo(() => (order ? calculateEDD(order, trip) : null), [order, trip]);

  if (loading || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <DriverScreenHeader title="Tracking" subtitle="Live status of your trip" />
        <LoadingState message="Loading trip tracking…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Tracking"
        subtitle={order ? 'Your active trip' : 'Nothing running right now'}
      />

      {offline && (
        <OfflineBanner message="You appear to be offline. Tracking data may be out of date." />
      )}

      {!order ? (
        <EmptyState
          icon="tracking"
          title="No active trip to track"
          message="Once you accept a job and start moving, its route and progress appear here. Accept work from More → Jobs."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <MapRouteView
            fromCity={order.pickup}
            toCity={order.delivery}
            progressPct={order.progressPct ?? 0}
            distanceKm={order.distanceKm ?? trip?.distanceKm ?? null}
            startedAtIso={
              trip?.startedAt ??
              order.statusHistory?.find(e => e.status === 'In Transit')?.at ??
              null
            }
            etaText={edd?.target ? `EDD ${edd.display}` : null}
            eddStatus={edd?.status ?? null}
            lastCoords={lastCoords}
          />

          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.infoTop}>
              <Text style={[styles.infoTitle, { color: colors.text }]} numberOfLines={1}>
                {order.id} · {order.customer}
              </Text>
              <StatusBadge status={order.workflowStatus ?? order.status} />
            </View>
            <InfoLine label="Route" value={`${order.pickup} → ${order.delivery}`} />
            <InfoLine label="Vehicle" value={order.vehicleNumber ?? 'Not assigned'} />
            <InfoLine label="Check-ins" value={`${checkIns.length} logged`} />
            <InfoLine
              label="Last GPS fix"
              value={
                lastCoords
                  ? `${lastCoords.lat.toFixed(4)}, ${lastCoords.lng.toFixed(4)}`
                  : 'None yet'
              }
            />
          </View>

          <AlertBanner
            severity="info"
            title="How tracking works"
            message="NFGT records your location when you check in at pickup and drop-off in the Trips tab — it does not stream live GPS in this release."
          />

          <PrimaryButton
            title="Open My Trip"
            onPress={() => navigation.navigate('DriverMyTrip')}
            style={styles.openBtn}
          />
        </ScrollView>
      )}
    </View>
  );
};
const InfoLine = ({ label, value }: { label: string; value: string }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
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
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
  },
  infoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 11,
  },
  infoTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: 'rgba(127,127,127,0.15)',
    gap: 10,
  },
  infoLabel: {
    fontSize: 13.5,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  openBtn: {
    marginHorizontal: 16,
    marginTop: 14,
  },
});

export default DriverTracking;
