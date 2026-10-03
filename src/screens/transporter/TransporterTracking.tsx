import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Order, Trip } from '../../types/data';
import {
  loadTransporterSnapshot,
  TransporterSnapshot,
} from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import MapRouteView from '../../components/ui/MapRouteView';
import { calculateEDD } from '../../utils/eta';
import { ChipGroup } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type TransporterTrackingProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterTracking'
>;

const TransporterTracking: React.FC<TransporterTrackingProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      setSelectedId(prev =>
        prev && snap.orders.some(o => o.id === prev)
          ? prev
          : snap.orders.find(o => o.status === 'in-transit')?.id ?? null
      );
    } catch (error) {
      console.error('Error loading tracking:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // HOOK ORDER: every hook above every early return below. `running`/`order`/
  // `trip` are derived here (NOT after the guard) because the hook needs them,
  // and they stay null-safe while `snapshot` is still null on the first render.
  const running = (snapshot?.orders ?? []).filter(o => o.status === 'in-transit');
  const order: Order | null =
    running.find(o => o.id === selectedId) ?? running[0] ?? null;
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
        <TransporterScreenHeader title="Truck Tracking" />
        <LoadingState message="Loading live trips…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Truck Tracking"
        subtitle={`${running.length} running trip${running.length === 1 ? '' : 's'}`}
        rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[styles.backText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      {running.length === 0 ? (
        <EmptyState
          icon="map"
          title="No running trips"
          message="When one of your trucks is In Transit on an order, its live route appears here."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Truck selector */}
          <ChipGroup
            options={running.map(o => ({
              key: o.id,
              label: `${o.vehicleNumber ?? 'TBA'} · ${o.id}`,
            }))}
            value={order?.id ?? ''}
            onChange={setSelectedId}
          />

          {/* Live-style map */}
          {order && (
            <>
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
                <InfoLine label="Order" value={`${order.id} · ${order.customer}`} />
                <InfoLine label="Driver" value={trip?.driver ?? order.driverName ?? '-'} />
                <InfoLine label="Check-ins" value={`${checkIns.length} logged`} />
              </View>
            </>
          )}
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
    ...SCREEN_WIDTH,
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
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
});

export default TransporterTracking;
