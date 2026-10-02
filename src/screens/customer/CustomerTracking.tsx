import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CompositeScreenProps,
} from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  CustomerStackParamList,
  CustomerTabParamList,
} from '../../types/navigation';
import { Order, RecoveryRequest } from '../../types/data';
import { loadCustomerRecoveryRequests, recoveryIssueLabel, recoveryStatusLabel } from '../../services/recoveryService';
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';
import {
  CustomerScreenHeader,
  OrderCard,
  SectionHeader,
} from './customerWidgets';
import { isOngoingOrder, loadCustomerSnapshot } from '../../services/customerService';
import { calculateEDD } from '../../utils/eta';
import { EDDBadge } from '../../components/ui/EddBadge';

type TrackingScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerTracking'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

const CustomerTracking: React.FC<TrackingScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [recoveryRequests, setRecoveryRequests] = useState<RecoveryRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const [snap, recoveries] = await Promise.all([
      loadCustomerSnapshot(user),
      loadCustomerRecoveryRequests(user),
    ]);
    setOrders(snap.orders.filter(isOngoingOrder));
    setRecoveryRequests(recoveries);
  }, [user]);

  useEffect(() => {
    fetchData()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [fetchData]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      fetchData().catch(() => undefined);
    });
    return unsub;
  }, [navigation, fetchData]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader
        title="Track Shipment"
        subtitle="Live status of your active shipments"
      />
      <View style={styles.recoverySection}>
        <View style={styles.recoveryHeader}>
          <View>
            <Text style={[styles.recoveryTitle, { color: colors.text }]}>Car Recovery</Text>
            <Text style={[styles.recoverySubtitle, { color: colors.textSecondary }]}>Roadside help and live job status</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('CustomerRecoveryRequest')}
            style={[styles.requestButton, { backgroundColor: colors.primary }]}
            accessibilityRole="button"
            accessibilityLabel="Request car recovery"
          >
            <Icon name="add" size={17} color={colors.surfaceLight} />
            <Text style={[styles.requestButtonText, { color: colors.surfaceLight }]}>Request</Text>
          </TouchableOpacity>
        </View>
        {recoveryRequests.length === 0 ? (
          <View style={[styles.recoveryEmpty, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Icon name="tow-truck" size={22} color={colors.accent} />
            <Text style={[styles.recoveryEmptyText, { color: colors.textSecondary }]}>No recovery requests yet.</Text>
          </View>
        ) : (
          recoveryRequests.slice(0, 3).map(request => (
            <TouchableOpacity
              key={request.id}
              onPress={() => navigation.navigate('CustomerRecoveryTracking', { requestId: request.id })}
              style={[styles.recoveryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              accessibilityRole="button"
              accessibilityLabel={`Track recovery request ${request.id}`}
            >
              <View style={styles.recoveryCardTop}>
                <Text style={[styles.recoveryId, { color: colors.textMuted }]}>{request.id}</Text>
                <StatusBadge status={recoveryStatusLabel(request.status)} />
              </View>
              <Text style={[styles.recoveryIssue, { color: colors.text }]} numberOfLines={1}>
                {request.issueDescription ?? recoveryIssueLabel(request.issueType)}
              </Text>
              <Text style={[styles.recoveryAddress, { color: colors.textSecondary }]} numberOfLines={1}>
                {request.location.address ?? 'UAE location'}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </View>
      <SectionHeader title={`Active shipments (${orders.length})`} />
      {/* Calculated EDD for the soonest active shipment. This screen had no
          ETA line of its own, so this is new UI rather than a swap. */}
      {orders[0] && (() => {
        const edd = calculateEDD(orders[0]);
        return edd.target ? (
          <View
            style={[
              styles.eddRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon name="calendar" size={16} color={colors.accent} />
            <Text style={[styles.eddText, { color: colors.textSecondary }]} numberOfLines={1}>
              {orders[0].id} · EDD {edd.display}
            </Text>
            {edd.status !== 'Scheduled' && <EDDBadge status={edd.status} />}
          </View>
        ) : null;
      })()}
      <FlatList
        data={orders}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            // Tapping anywhere on the card (except the inner Track button)
            // opens the tracking details for this order.
            onPress={() =>
              navigation.navigate('CustomerTrackShipment', { orderId: item.id })
            }
            onTrack={() =>
              navigation.navigate('CustomerTrackShipment', { orderId: item.id })
            }
          />
        )}
        ListEmptyComponent={
          loading ? null : (
            <EmptyState
              icon="trips-outline"
              title="Nothing to track yet"
              message="When an order is confirmed and moving, you can follow its journey here."
              action={
                <PrimaryButton
                  title="Create a Load Request"
                  onPress={() => navigation.navigate('CustomerCreateLoad')}
                />
              }
            />
          )
        }
      />
    </View>
  );
};

export default CustomerTracking;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    paddingBottom: 24,
  },
  eddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  eddText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  recoverySection: {
    paddingHorizontal: 16,
    marginTop: 14,
  },
  recoveryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recoveryTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  recoverySubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  requestButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  recoveryEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
  },
  recoveryEmptyText: {
    fontSize: 13,
  },
  recoveryCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    marginBottom: 8,
  },
  recoveryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recoveryId: {
    fontSize: 12,
    fontWeight: '700',
  },
  recoveryIssue: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  recoveryAddress: {
    fontSize: 12,
    marginTop: 3,
  },
});