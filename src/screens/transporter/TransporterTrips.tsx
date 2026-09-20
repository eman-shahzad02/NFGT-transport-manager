import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Order, Trip } from '../../types/data';
import { loadTransporterSnapshot, TransporterSnapshot } from '../../services/transporterService';
import { effectiveWorkflowStatus } from '../../services/driverService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterTrips'>;

interface TripRow { trip: Trip; order: Order | null; workflow: string; }

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const TransporterTrips: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [tab, setTab] = useState<TabKey>('active');

  const load = useCallback(async () => {
    if (!user) return;
    try { setSnapshot(await loadTransporterSnapshot(user)); }
    catch (error) { console.error('Error loading trips:', error); }
    finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rows: TripRow[] = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.trips.map(trip => {
      const order = snapshot.orders.find(o => o.id === trip.orderId) ?? null;
      const workflow = order ? effectiveWorkflowStatus(order) : trip.status === 'completed' ? 'Completed' : 'Order Created';
      return { trip, order, workflow };
    });
  }, [snapshot]);

  const filtered = useMemo(() => {
    return rows.filter(r => {
      if (tab === 'active') return r.trip.status === 'in-transit' || r.workflow === 'In Transit';
      if (tab === 'upcoming') return r.trip.status === 'pending';
      return r.trip.status === 'completed';
    });
  }, [rows, tab]);

  if (loading) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Trips" />
        <LoadingState message="Loading trips…" />
      </View>
    );
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Trips"
        subtitle={`${rows.length} total · ${filtered.length} ${tab}`}
        rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[s.doneText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      <View style={s.tabRow}>
        {TABS.map(t => {
          const active = tab === t.key;
          const count = rows.filter(r => {
            if (t.key === 'active') return r.trip.status === 'in-transit';
            if (t.key === 'upcoming') return r.trip.status === 'pending';
            return r.trip.status === 'completed';
          }).length;
          return (
            <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={[s.tabChip, { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border }]}>
              <Text style={[s.tabText, { color: active ? '#FFFFFF' : colors.textSecondary }]}>
                {t.label}{count > 0 ? ` (${count})` : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {filtered.length === 0 ? (
        <EmptyState icon="trips" title={`No ${tab} trips`} message="Trips appear here as orders are assigned and progress." />
      ) : (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          {filtered.map(r => (
            <TouchableOpacity key={r.trip.id} style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => r.order && navigation.navigate('TransporterOrderDetails', { orderId: r.order.id })} activeOpacity={0.85}>
              <View style={s.cardTop}>
                <View style={s.cardMain}>
                  <Text style={[s.tripId, { color: colors.text }]}>{r.trip.id}</Text>
                  <Text style={[s.route, { color: colors.textSecondary }]} numberOfLines={1}>{r.trip.pickup} → {r.trip.delivery}</Text>
                </View>
                <StatusBadge status={r.trip.status} />
              </View>
              <View style={s.metaRow}>
                <Text style={[s.meta, { color: colors.textSecondary }]}>Driver: {r.trip.driver || '—'}</Text>
                <Text style={[s.meta, { color: colors.textSecondary }]}>Truck: {r.trip.vehicle || '—'}</Text>
              </View>
              {r.order && <Text style={[s.meta, { color: colors.textSecondary }]}>Order: {r.order.id} · {r.order.customer}</Text>}
              <Text style={[s.workflow, { color: colors.accent }]}>{r.workflow}</Text>
            </TouchableOpacity>
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  tabRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  tabChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  tabText: { fontSize: 12.5, fontWeight: '700' },
  card: { borderRadius: 14, borderWidth: 1, padding: 13, marginHorizontal: 16, marginTop: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardMain: { flex: 1 },
  tripId: { fontSize: 15, fontWeight: '800' },
  route: { fontSize: 12.5, marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  meta: { fontSize: 11.5 },
  workflow: { fontSize: 11.5, fontWeight: '700', marginTop: 6 },
});

export default TransporterTrips;
