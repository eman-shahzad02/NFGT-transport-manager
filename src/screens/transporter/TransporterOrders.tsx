import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
} from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  TransporterStackParamList,
  TransporterTabParamList,
} from '../../types/navigation';
import { Order } from '../../types/data';
import {
  assignTruckToOrder,
  advanceMyOrderStep,
  loadTransporterSnapshot,
  nextStepFor,
  TransporterSnapshot,
} from '../../services/transporterService';
import SearchBar from '../../components/ui/SearchBar';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PrimaryButton from '../../components/ui/PrimaryButton';
import FormInput from '../../components/forms/FormInput';
import Icon from '../../components/Icon';
import { ChipGroup } from '../driver/driverWidgets';
import { TransporterOrderCard, SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type OrdersProps = CompositeScreenProps<
  BottomTabScreenProps<TransporterTabParamList, 'TOrders'>,
  NativeStackScreenProps<TransporterStackParamList, 'TransporterTabs'>
>;

const TABS = [
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'completed', label: 'Completed' },
];

const SORT_OPTIONS = [
  { key: 'recent', label: 'Sort: Recent' },
  { key: 'amount', label: 'Sort: Value' },
];

const TransporterOrders: React.FC<OrdersProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [tab, setTab] = useState<'ongoing' | 'completed'>('ongoing');
  const [query, setQuery] = useState('');
  const [fromCity, setFromCity] = useState('');
  const [toCity, setToCity] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<string>('recent');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [assignOrder, setAssignOrder] = useState<Order | null>(null);
  const [assignPlate, setAssignPlate] = useState('');
  const [assignDriver, setAssignDriver] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
    } catch (error) {
      console.error('Error loading transporter orders:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const tripFor = useCallback(
    (o: Order) => snapshot?.trips.find(t => t.orderId === o.id) ?? null,
    [snapshot]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = (snapshot?.orders ?? []).filter(o => {
      const ongoing = o.status !== 'completed' && o.status !== 'cancelled';
      if (tab === 'ongoing' ? !ongoing : ongoing) return false;
      if (fromCity && !o.pickup.toLowerCase().includes(fromCity.toLowerCase()))
        return false;
      if (toCity && !o.delivery.toLowerCase().includes(toCity.toLowerCase()))
        return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.pickup.toLowerCase().includes(q) ||
        o.delivery.toLowerCase().includes(q)
      );
    });
    list = [...list].sort((a, b) =>
      sort === 'amount'
        ? Number(b.amount) - Number(a.amount)
        : b.id.localeCompare(a.id)
    );
    return list;
  }, [snapshot, tab, query, fromCity, toCity, sort]);

  const ongoingCount =
    snapshot?.orders.filter(
      o => o.status !== 'completed' && o.status !== 'cancelled'
    ).length ?? 0;

  const handleAdvance = async (order: Order) => {
    const step = nextStepFor(order);
    if (!step) return;
    setBusyId(order.id);
    try {
      // Same engine as Driver panel: workflowStatus + statusHistory + trip.
      await advanceMyOrderStep(order, step);
      await load();
    } catch (error) {
      console.error('Failed to update order status:', error);
    } finally {
      setBusyId(null);
    }
  };

  const handleAssign = async () => {
    if (!user || !assignOrder || !assignPlate.trim() || !assignDriver.trim()) return;
    setBusyId(assignOrder.id);
    try {
      await assignTruckToOrder(
        user,
        assignOrder,
        assignPlate.trim().toUpperCase(),
        assignDriver.trim()
      );
      setAssignOrder(null);
      setAssignPlate('');
      setAssignDriver('');
      await load();
    } catch (error) {
      console.error('Failed to assign truck:', error);
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Orders" subtitle="Fulfilled shipments" />
        <LoadingState message="Loading orders…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Orders"
        subtitle="Shipments fulfilled by your fleet"
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        placeholder="Search orders, routes…"
      />
      <ChipGroup
        options={[
          { key: 'ongoing', label: `Ongoing (${ongoingCount})` },
          {
            key: 'completed',
            label: `Completed (${snapshot.orders.length - ongoingCount})`,
          },
        ]}
        value={tab}
        onChange={key => setTab(key as 'ongoing' | 'completed')}
      />
      <View style={styles.filtersBar}>
        <TouchableOpacity
          style={[
            styles.filterToggle,
            {
              backgroundColor: showFilters ? colors.primary : colors.surface,
              borderColor: showFilters ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setShowFilters(v => !v)}
        >
          <Icon
            name="filter"
            size={15}
            color={showFilters ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.filterToggleText,
              { color: showFilters ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Filters
          </Text>
        </TouchableOpacity>
        {showFilters && (
          <View style={styles.cityFilters}>
            <View style={styles.cityField}>
              <FormInput
                label="From City"
                value={fromCity}
                onChangeText={setFromCity}
                                placeholder="e.g. Mussafah"
              />
            </View>
            <View style={styles.cityField}>
              <FormInput
                label="To City"
                value={toCity}
                onChangeText={setToCity}
                            placeholder="e.g. Al Ain"
              />
            </View>
          </View>
        )}
      </View>

      {rows.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="orders"
            title={tab === 'ongoing' ? 'No ongoing orders' : 'No completed orders'}
            message={
              tab === 'ongoing'
                ? 'Win a load or get assigned a shipment and it will appear here for fulfilment.'
                : 'Completed deliveries will build up here with their earnings.'
            }
            action={
              <TouchableOpacity
                style={[styles.emptyCta, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('TLoads')}
              >
                <Text style={styles.emptyCtaText}>View Available Loads</Text>
              </TouchableOpacity>
            }
          />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {rows.map(order => {
            const trip = tripFor(order);
            const step = nextStepFor(order);
            const ongoing =
              order.status !== 'completed' && order.status !== 'cancelled';
            return (
              <TransporterOrderCard
                key={order.id}
                order={order}
                trip={trip}
                onPress={() =>
                  navigation.navigate('TransporterOrderDetails', { orderId: order.id })
                }
              >
                {/* Real workflow banners — same engine as Driver panel */}
                {ongoing && !order.vehicleNumber && snapshot.vehicles.length > 0 && (
                  <AlertBanner
                    severity="warning"
                    title="Truck not assigned"
                    message="Assign one of your trucks to start this shipment."
                    actionLabel="Assign"
                    onAction={() => {
                      setAssignOrder(order);
                      setAssignPlate('');
                      setAssignDriver('');
                    }}
                  />
                )}
                {ongoing && !!order.vehicleNumber && step && busyId !== order.id && (
                  <AlertBanner
                    severity="info"
                    title={`Status update for ${order.vehicleNumber} is pending`}
                    message={`Next milestone: ${step.label}. Keep the customer timeline current.`}
                    actionLabel="Update"
                    onAction={() => handleAdvance(order)}
                  />
                )}
                {busyId === order.id && (
                  <AlertBanner severity="info" message="Updating status…" />
                )}
                {order.status === 'completed' && order.paymentStatus !== 'paid' && (
                  <AlertBanner
                    severity="warning"
                    title="Payment pending"
                    message="Update documents and get instant payments."
                    actionLabel="Ledger"
                    onAction={() => {/* navigation.navigate('TransporterEarnings') */}}
                  />
                )}
              </TransporterOrderCard>
            );
          })}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Assign truck & driver modal */}
      <Modal
        visible={assignOrder !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAssignOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.assignCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.assignTitle, { color: colors.text }]}>
              Assign Truck & Driver
            </Text>
            <Text
              style={[styles.assignSub, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {assignOrder?.pickup} → {assignOrder?.delivery}
            </Text>
            <Text style={[styles.pickLabel, { color: colors.text }]}>Select truck</Text>
            <View style={styles.plateWrap}>
              {snapshot.vehicles.map(v => {
                const active = assignPlate === v.number;
                return (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.plateChip,
                      {
                        backgroundColor: active ? colors.primary : colors.background,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => {
                      setAssignPlate(v.number);
                      setAssignDriver(v.driver);
                    }}
                  >
                    <Text
                      style={[
                        styles.plateChipText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {v.number}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FormInput
              label="Driver name"
              value={assignDriver}
              onChangeText={setAssignDriver}
              placeholder="e.g. Usman Khan"
            />
            <View style={styles.assignActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setAssignOrder(null)}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={busyId ? 'Assigning…' : 'Confirm'}
                onPress={handleAssign}
                disabled={!!busyId || !assignPlate}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  emptyCtaText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  filtersBar: {
    marginHorizontal: 16,
  },
  filterToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 4,
  },
  filterToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  cityFilters: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  cityField: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  assignCard: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  assignTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  assignSub: {
    fontSize: 13,
    marginTop: 3,
    marginBottom: 12,
  },
  pickLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  plateWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  plateChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  plateChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  assignActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
  },
});

export default TransporterOrders;




