import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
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
import { Order } from '../../types/data';
import SearchBar from '../../components/ui/SearchBar';
import EmptyState from '../../components/ui/EmptyState';
import {
  CustomerScreenHeader,
  OrderCard,
  SegmentedTabs,
} from './customerWidgets';
import { isOngoingOrder, loadCustomerSnapshot } from '../../services/customerService';

type OrdersScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerOrders'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

const TABS = ['Ongoing', 'Completed'] as const;
type OrderTab = (typeof TABS)[number];

const CustomerOrders: React.FC<OrdersScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<OrderTab>('Ongoing');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const snap = await loadCustomerSnapshot(user);
    // Newest first
    const sorted = [...snap.orders].sort((a, b) =>
      (b.orderDate ?? '').localeCompare(a.orderDate ?? '')
    );
    setOrders(sorted);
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter(order => {
      if (tab === 'Ongoing' ? !isOngoingOrder(order) : order.status !== 'completed') {
        return false;
      }
      if (!q) return true;
      const haystack = [
        order.id,
        order.pickup,
        order.delivery,
        order.cargo,
        order.vehicleNumber ?? '',
        order.driverName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, tab, query]);

  const openTracking = (orderId: string) =>
    navigation.navigate('CustomerTrackShipment', { orderId });

  return (
    <View style={[styles.flex, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <CustomerScreenHeader title="My Orders" subtitle="Shipments booked with NFGT" />
      <SearchBar value={query} onChangeText={setQuery} onClear={() => setQuery('')} placeholder="Search orders, routes, trucks…" />
      <SegmentedTabs tabs={TABS} value={tab} onChange={setTab} />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            // Tapping anywhere on the card (except the inner Track button)
            // opens the tracking details for this order.
            onPress={() => openTracking(item.id)}
            onTrack={() => openTracking(item.id)}
          />
        )}
        ListEmptyComponent={
          loading ? null : (
            <EmptyState
              icon="orders-outline"
              title={tab === 'Ongoing' ? 'No ongoing shipments' : 'No completed orders'}
              message={
                query
                  ? 'Try a different search term.'
                  : tab === 'Ongoing'
                    ? 'Once a load request is confirmed, your active shipments appear here.'
                    : 'Delivered orders will be listed here with payment status.'
              }
            />
          )
        }
      />
    </View>
  );
};

export default CustomerOrders;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    paddingBottom: 24,
  },
});