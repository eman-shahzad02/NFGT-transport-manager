import React, { useCallback, useMemo, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { Order } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { buildEarningsLedger, loadDriverSnapshot } from '../../services/driverService';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import SearchBar from '../../components/ui/SearchBar';
import ConfirmModal from '../../components/ui/ConfirmModal';
import { DriverScreenHeader } from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type HistoryProps = NativeStackScreenProps<DriverStackParamList, 'DriverTripHistory'>;

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Payment Pending' },
] as const;

const DriverTripHistory: React.FC<HistoryProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );
  const [ledger, setLedger] = useState<ReturnType<typeof buildEarningsLedger>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [detailEntry, setDetailEntry] = useState<
    ReturnType<typeof buildEarningsLedger>[number] | null
  >(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [snapshot, freshOrders] = await Promise.all([
        loadDriverSnapshot(user),
        dataRepository.getOrders(),
      ]);
      setOrders(freshOrders);
      setLedger(buildEarningsLedger(snapshot.trips, snapshot.orders));
    } catch (error) {
      console.error('Error loading trip history:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const rows = useMemo(() => {
    const q = query.toLowerCase();
    return ledger.filter(entry => {
      const order =
        orders.find(o => o.id === entry.trip.orderId) ?? entry.order;
      if (filter !== 'all' && (order?.paymentStatus ?? 'pending') !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.trip.id.toLowerCase().includes(q) ||
        entry.trip.pickup.toLowerCase().includes(q) ||
        entry.trip.delivery.toLowerCase().includes(q) ||
        entry.trip.customer.toLowerCase().includes(q)
      );
    });
  }, [ledger, orders, query, filter]);

  const totals = useMemo(() => {
    const distance = rows.reduce((sum, e) => sum + (e.trip.distanceKm ?? 0), 0);
    const earned = rows.reduce((sum, e) => sum + e.amount, 0);
    return { distance, earned };
  }, [rows]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader title="Trip History" subtitle="Completed deliveries" showBackButton onBackPress={goBack} />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        placeholder="Search trips, routes, customers..."
      />
      <View style={styles.filterRow}>
        {FILTERS.map(f => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setFilter(f.key)}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: active ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <LoadingState message="Loading history…" />
      ) : rows.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="history"
            title="No completed trips"
            message={
              query || filter !== 'all'
                ? 'Nothing matches the current search or payment filter.'
                : 'Finished deliveries will be listed here with route, customer and payment status.'
            }
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Totals strip */}
          <View
            style={[
              styles.totalsCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.totalItem}>
              <Icon name="trips" size={16} color={colors.primary} />
              <Text style={[styles.totalValue, { color: colors.text }]}>
                {rows.length}
              </Text>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                trips
              </Text>
            </View>
            <View style={styles.totalItem}>
              <Icon name="route" size={16} color={colors.info} />
              <Text style={[styles.totalValue, { color: colors.text }]}>
                {totals.distance.toLocaleString()} km
              </Text>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                covered
              </Text>
            </View>
            <View style={styles.totalItem}>
              <Icon name="earnings" size={16} color={colors.secondary} />
              <Text style={[styles.totalValue, { color: colors.secondary }]}>
                {formatCurrency(totals.earned)}
              </Text>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                earned
              </Text>
            </View>
          </View>

          {rows.map(entry => {
            const order =
              orders.find(o => o.id === entry.trip.orderId) ?? entry.order;
            const date =
              (entry.trip.completedAt ?? entry.trip.updatedAt ?? '').slice(0, 10);
            const payment = order?.paymentStatus ?? 'pending';
            return (
              <TouchableOpacity
                key={entry.trip.id}
                style={[
                  styles.rowCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => setDetailEntry({ ...entry, order })}
                activeOpacity={0.8}
              >
                <View style={styles.rowMain}>
                  <View style={styles.rowTopRow}>
                    <Text style={[styles.rowRoute, { color: colors.text }]} numberOfLines={1}>
                      {entry.trip.pickup} → {entry.trip.delivery}
                    </Text>
                    <StatusBadge status={payment === 'paid' ? 'paid' : 'pending'} />
                  </View>
                  <Text style={[styles.rowMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {date} · {order?.customer ?? entry.trip.customer} ·{' '}
                    {entry.trip.id}
                    {entry.trip.distanceKm != null
                      ? ` · ${entry.trip.distanceKm} km`
                      : ''}
                  </Text>
                  <Text style={[styles.rowEarnings, { color: colors.secondary }]}>
                    + {formatCurrency(entry.amount)}
                  </Text>
                </View>
                <Icon name="forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            );
          })}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Trip detail modal */}
      <Modal
        visible={detailEntry !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailEntry(null)}
      >
        <View style={styles.modalOverlay}>
          {detailEntry && (
            <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                  {detailEntry.trip.pickup} → {detailEntry.trip.delivery}
                </Text>
                <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => setDetailEntry(null)}>
                  <Icon name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <DetailRow
                icon="calendar"
                label="Completed"
                value={(detailEntry.trip.completedAt ?? '').slice(0, 10) || '-'}
              />
              <DetailRow
                icon="customers"
                label="Customer"
                value={detailEntry.order?.customer ?? detailEntry.trip.customer}
              />
              <DetailRow icon="vehicle" label="Vehicle" value={detailEntry.trip.vehicle} />
              <DetailRow
                icon="route"
                label="Distance"
                value={
                  detailEntry.trip.distanceKm != null
                    ? `${detailEntry.trip.distanceKm} km`
                    : '-'
                }
              />
              <DetailRow
                icon="receipt"
                label="Payment"
                value={
                  (detailEntry.order?.paymentStatus ?? 'pending') === 'paid'
                    ? 'Paid'
                    : 'Pending'
                }
              />
              <DetailRow
                icon="earnings"
                label="Your Earnings"
                value={`${formatCurrency(detailEntry.amount)}`}
                highlight
              />
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

type DetailIcon = 'calendar' | 'customers' | 'vehicle' | 'route' | 'receipt' | 'earnings';

const DetailRow: React.FC<{
  icon: DetailIcon;
  label: string;
  value: string;
  highlight?: boolean;
}> = ({ icon, label, value, highlight }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.detailLine}>
      <Icon name={icon} size={16} color={colors.textSecondary} />
      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <Text
        style={[
          styles.detailValue,
          { color: highlight ? colors.secondary : colors.text },
        ]}
      >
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  totalsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 12,
  },
  totalItem: {
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  totalValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  totalLabel: {
    fontSize: 11.5,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  rowMain: {
    flex: 1,
    gap: 4,
  },
  rowTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowRoute: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  rowMeta: {
    fontSize: 11.5,
  },
  rowEarnings: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
  },
  detailLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
  },
  detailLabel: {
    fontSize: 13.5,
    flex: 1,
    marginLeft: 4,
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '700',
    maxWidth: '55%',
    textAlign: 'right',
  },
});

export default DriverTripHistory;




