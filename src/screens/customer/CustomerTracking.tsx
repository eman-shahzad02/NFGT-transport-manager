import React, { useCallback, useEffect, useState } from 'react';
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
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import {
  CustomerScreenHeader,
  OrderCard,
  SectionHeader,
} from './customerWidgets';
import { isOngoingOrder, loadCustomerSnapshot } from '../../services/customerService';

type TrackingScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'CustomerTracking'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

const CustomerTracking: React.FC<TrackingScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    const snap = await loadCustomerSnapshot(user);
    setOrders(snap.orders.filter(isOngoingOrder));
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
      <SectionHeader title={`Active shipments (${orders.length})`} />
      <FlatList
        data={orders}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <OrderCard
            order={item}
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
});