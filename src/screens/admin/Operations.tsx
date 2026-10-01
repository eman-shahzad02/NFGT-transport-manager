import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Load, Order, Trip, Bid } from '../../types/data';
import {
  AdminOperationsParamList,
  AdminStackParamList,
} from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Icon from '../../components/Icon';

type OpsNavigation = NativeStackNavigationProp<AdminOperationsParamList>;
/** Parent tab navigator of the Operations stack (HOME | OPERATIONS | … | MORE). */
type AdminTabsNavigation = BottomTabNavigationProp<AdminStackParamList>;

/**
 * Admin Operations module.
 *
 * Central logistics control tower: pipeline counters for loads, bids and
 * orders, a pending-assignment queue and the active trip board. Every
 * counter is a shortcut into the corresponding filtered list.
 */
const Operations: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<OpsNavigation>();

  const [loads, setLoads] = useState<Load[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [l, b, o, t] = await Promise.all([
        dataRepository.getLoads(),
        dataRepository.getBids(),
        dataRepository.getOrders(),
        dataRepository.getTrips(),
      ]);
      setLoads(l);
      setBids(b);
      setOrders(o);
      setTrips(t);
    } catch (e) {
      console.error('Error loading operations data:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  // --- pipeline counters -------------------------------------------------
  const availableLoads = loads.filter((l) => l.status === 'Available').length;
  const assignedLoads = loads.filter((l) => l.status === 'Assigned').length;
  const pendingBids = bids.filter((b) => b.status === 'pending').length;
  const activeOrders = orders.filter(
    (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'in-transit'
  ).length;
  const inTransitOrders = orders.filter((o) => o.status === 'in-transit').length;
  const deliveredOrders = orders.filter(
    (o) => o.workflowStatus === 'Delivered' && o.status !== 'completed'
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'completed').length;
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled').length;
  const pickupPending = orders.filter(
    (o) =>
      (o.status === 'confirmed' || o.status === 'pending') &&
      (!o.workflowStatus ||
        ['Order Created', 'Vehicle Assigned', 'Driver Assigned', 'Loading Pending'].includes(
          o.workflowStatus
        ))
  ).length;

  // Orders that still need a transporter / driver / vehicle.
  const pendingAssignments = orders.filter(
    (o) =>
      o.status !== 'completed' &&
      o.status !== 'cancelled' &&
      (!o.transporterId || !o.assignedDriverId || !o.assignedVehicleId)
  );

  const activeTrips = trips.filter((t) => t.status === 'in-transit' || t.status === 'pending');

  // Navigation helpers (Loads / Orders / Fleet live in this tab stack now).
  const openLoads = (status: string) => {
    navigation.navigate('Loads', { status });
  };
  const openOrders = (status: string) => {
    navigation.navigate('Orders', { status });
  };
  const openTrips = async (status: string) => {
    // Trips live in the Fleet stack nested inside this Operations tab; Fleet is
    // not the active route yet, so navigate to it first, then into Trips.
    const tabs = navigation.getParent<AdminTabsNavigation>();
    tabs?.navigate('Operations', {
      screen: 'Fleet',
      params: { screen: 'Trips', params: { status } },
    });
  };
  const openOrder = (id: string) => {
    const tabs = navigation.getParent<AdminTabsNavigation>();
    tabs?.navigate('More', { screen: 'OrderDetails', params: { id } });
  };

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading operations..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Marketplace pipeline */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Marketplace</Text>
        <View style={styles.statsRow}>
          <StatCard iconName="loads" label="Available Loads" value={availableLoads} color={colors.primary} onPress={() => openLoads('Available')} />
          <StatCard iconName="route" label="Assigned Loads" value={assignedLoads} color={colors.accent} onPress={() => openLoads('Assigned')} />
          <StatCard iconName="note" label="Open Bids" value={pendingBids} color={colors.info} onPress={() => openLoads('Available')} />
        </View>

        {/* Order pipeline */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Order Pipeline</Text>
        <View style={styles.statsRow}>
          <StatCard iconName="time" label="Pickup Pending" value={pickupPending} color={colors.warning} onPress={() => openOrders('confirmed')} />
          <StatCard iconName="trips" label="In Transit" value={inTransitOrders} color={colors.primary} onPress={() => openOrders('in-transit')} />
          <StatCard iconName="package" label="Delivery Pending" value={deliveredOrders} color={colors.accent} onPress={() => openOrders('in-transit')} />
        </View>
        <View style={styles.statsRow}>
          <StatCard iconName="check-circle" label="Completed" value={completedOrders} color={colors.success} onPress={() => openOrders('completed')} />
          <StatCard iconName="close-circle" label="Cancelled" value={cancelledOrders} color={colors.error} onPress={() => openOrders('cancelled')} />
          <StatCard iconName="orders" label="Active Orders" value={activeOrders} color={colors.info} onPress={() => openOrders('All')} />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Car Recovery</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AdminRecovery')} style={[styles.countPill, { backgroundColor: colors.primary }]}>
            <Icon name="tow-truck" size={16} color={colors.surfaceLight} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('AdminRecovery')} style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open car recovery operations">
          <View style={styles.assignmentLeft}>
            <Text style={[styles.assignmentTitle, { color: colors.text }]}>Dispatch and monitor recovery jobs</Text>
            <Text style={[styles.assignmentSub, { color: colors.textSecondary }]}>Review requests, assign drivers and vehicles, and update status.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Equipment Rental</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AdminEquipmentRentals')} style={[styles.countPill, { backgroundColor: colors.primary }]}>
            <Icon name="crane" size={16} color={colors.surfaceLight} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('AdminEquipmentRentals')} style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open equipment rental requests">
          <View style={styles.assignmentLeft}>
            <Text style={[styles.assignmentTitle, { color: colors.text }]}>Review and confirm hire requests</Text>
            <Text style={[styles.assignmentSub, { color: colors.textSecondary }]}>Confirm rentals, assign operators and update hire status.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('AdminEquipment')} style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open equipment catalog">
          <View style={styles.assignmentLeft}>
            <Text style={[styles.assignmentTitle, { color: colors.text }]}>Manage the hire fleet catalog</Text>
            <Text style={[styles.assignmentSub, { color: colors.textSecondary }]}>Add or edit cranes, lowbeds, trailers and forklifts with their rates.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quotations / RFQ</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AdminRFQ')} style={[styles.countPill, { backgroundColor: colors.primary }]}>
            <Icon name="quotation" size={16} color={colors.surfaceLight} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('AdminRFQ')} style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open quotation requests">
          <View style={styles.assignmentLeft}>
            <Text style={[styles.assignmentTitle, { color: colors.text }]}>Price bespoke project logistics requests</Text>
            <Text style={[styles.assignmentSub, { color: colors.textSecondary }]}>Quote lifting, relocation and freight work that is not tied to a load.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Ratings</Text>
          <TouchableOpacity onPress={() => navigation.navigate('AdminRatings')} style={[styles.countPill, { backgroundColor: colors.primary }]}>
            <Icon name="star" size={16} color={colors.surfaceLight} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('AdminRatings')} style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Open delivery ratings">
          <View style={styles.assignmentLeft}>
            <Text style={[styles.assignmentTitle, { color: colors.text }]}>Monitor customer ratings</Text>
            <Text style={[styles.assignmentSub, { color: colors.textSecondary }]}>Spot consistently low-rated drivers and transporters across completed orders.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        {/* Pending assignments */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Pending Assignments</Text>
          <View style={[styles.countPill, { backgroundColor: colors.error }]}>
            <Text style={styles.countPillText}>{pendingAssignments.length}</Text>
          </View>
        </View>
        <Text style={[styles.sectionHint, { color: colors.textMuted }]}>
          Orders missing a transporter, driver or vehicle.
        </Text>
        {pendingAssignments.length === 0 ? (
          <EmptyState icon="check-circle" title="All assigned" message="Every active order has a transporter, driver and vehicle." />
        ) : (
          pendingAssignments.slice(0, 5).map((o) => (
            <TouchableOpacity
              key={o.id}
              style={[styles.assignmentCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => openOrder(o.id)}
              activeOpacity={0.7}
            >
              <View style={styles.assignmentLeft}>
                <Text style={[styles.assignmentTitle, { color: colors.text }]}>
                  {o.id} · {o.pickup} → {o.delivery}
                </Text>
                <Text style={[styles.assignmentSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {o.customer} · {o.cargo}
                </Text>
                <View style={styles.missingRow}>
                  {!o.transporterId && <Text style={[styles.missingTag, { backgroundColor: `${colors.error}15`, color: colors.error }]}>Transporter</Text>}
                  {!o.assignedDriverId && <Text style={[styles.missingTag, { backgroundColor: `${colors.error}15`, color: colors.error }]}>Driver</Text>}
                  {!o.assignedVehicleId && <Text style={[styles.missingTag, { backgroundColor: `${colors.error}15`, color: colors.error }]}>Vehicle</Text>}
                </View>
              </View>
              <Icon name="chevron-right" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          ))
        )}

        {/* Active trips */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Trips</Text>
          <TouchableOpacity onPress={() => openTrips('in-transit')}>
            <View style={[styles.countPill, { backgroundColor: colors.primary }]}>
              <Text style={styles.countPillText}>{activeTrips.length}</Text>
            </View>
          </TouchableOpacity>
        </View>
        {activeTrips.length === 0 ? (
          <EmptyState icon="trips" title="No active trips" message="Trips appear here once drivers start moving." />
        ) : (
          activeTrips.map((t) => (
            <View key={t.id} style={[styles.tripCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.tripHeader}>
                <Text style={[styles.tripTitle, { color: colors.text }]}>
                  {t.id} · {t.pickup} → {t.delivery}
                </Text>
                <StatusBadge status={t.status} />
              </View>
              <Text style={[styles.tripSub, { color: colors.textSecondary }]}>
                {t.driver} · {t.vehicle} · {t.customer}
              </Text>
              {typeof t.progressPct === 'number' && (
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${Math.min(100, Math.max(0, t.progressPct))}%` }]} />
                </View>
              )}
            </View>
          ))
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '700', marginHorizontal: 16, marginTop: 18, marginBottom: 10 },
  sectionHint: { fontSize: 12, marginHorizontal: 16, marginTop: -4, marginBottom: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: 16 },
  countPill: { minWidth: 26, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 13, alignItems: 'center' },
  countPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, paddingHorizontal: 4 },
  assignmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  assignmentLeft: { flex: 1 },
  assignmentTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  assignmentSub: { fontSize: 12, marginBottom: 6 },
  missingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  missingTag: { fontSize: 10, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  tripCard: { marginHorizontal: 16, marginVertical: 6, padding: 14, borderRadius: 12, borderWidth: 1 },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tripTitle: { fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  tripSub: { fontSize: 12, marginBottom: 8 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
});

export default Operations;

