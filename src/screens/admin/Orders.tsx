import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { dataRepository } from '../../services/dataRepository';
import { Order } from '../../types/data';
import { AdminOperationsParamList } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import SearchBar from '../../components/ui/SearchBar';
import ScreenHeader from '../../components/ui/ScreenHeader';
import StatusChip from '../../components/ui/StatusChip';
import { formatCurrency } from '../../utils/currency';
import DataCard from '../../components/ui/DataCard';
import Icon from '../../components/Icon';
import Fab from '../../components/ui/Fab';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';
import SecondaryButton from '../../components/ui/SecondaryButton';
import { useBackNavigation } from '../../hooks/useBackNavigation';

const ORDERS_STATUS_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'In-Transit', value: 'in-transit' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const Orders: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<RouteProp<AdminOperationsParamList, 'Orders'>>();
  const navigation = useNavigation<NativeStackNavigationProp<AdminOperationsParamList>>();
  const goBack = useBackNavigation(() => navigation.navigate('Operations'));
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(route.params?.status ?? 'All');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    filterOrders();
  }, [orders, search, statusFilter]);

  const loadOrders = async () => {
    try {
      const data = await dataRepository.getOrders();
      setOrders(data);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterOrders = () => {
    let filtered = [...orders];

    if (search) {
      filtered = filtered.filter(
        (order) =>
          order.customer.toLowerCase().includes(search.toLowerCase()) ||
          order.pickup.toLowerCase().includes(search.toLowerCase()) ||
          order.delivery.toLowerCase().includes(search.toLowerCase()) ||
          order.cargo.toLowerCase().includes(search.toLowerCase()) ||
          order.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((order) => order.status === statusFilter);
    }

    setFilteredOrders(filtered);
  };

  const renderOrderItem = ({ item }: { item: Order }) => (
    <DataCard
      title={`Order ${item.id}`}
      subtitle={`${item.orderDate} • ${item.customer}`}
      onPress={() => {
        setSelectedOrder(item);
        setShowDetailsModal(true);
      }}
    >
      <View style={styles.orderDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Route:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.pickup} → {item.delivery}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Cargo:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.cargo}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Quantity:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.quantity}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Amount:</Text>
          <Text style={[styles.detailValue, { color: colors.primary }]}>{formatCurrency(item.amount)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
          <StatusChip status={item.status} size="small" />
        </View>
        {(item.workflowStatus || item.transporterName || item.assignedDriverId) && (
          <View style={[styles.lifecycleRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            {item.workflowStatus ? (
              <Text style={[styles.lifecycleBadge, { color: colors.accent }]}>{item.workflowStatus}</Text>
            ) : null}
            {item.transporterName ? (
              <Text style={[styles.lifecycleBadge, { color: colors.info }]} numberOfLines={1}>{item.transporterName}</Text>
            ) : null}
          </View>
        )}
      </View>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.detailsBtn, { backgroundColor: colors.primary }]}
          onPress={() =>
            navigation.getParent()?.navigate('More', { screen: 'OrderDetails', params: { id: item.id } })
          }
        >
          <Icon name="eye" size={14} color="#FFFFFF" />
          <Text style={styles.detailsBtnText}>Full Lifecycle</Text>
        </TouchableOpacity>
      </View>
    </DataCard>
  );

  const renderFilterChips = () => (
    <ChipGroup
      items={ORDERS_STATUS_FILTERS}
      selectedValues={[statusFilter]}
      onChange={(values) => setStatusFilter(values[0])}
    />
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading orders...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <ScreenHeader
          title="Orders"
          subtitle={`${orders.length} total order${orders.length === 1 ? '' : 's'}`}
          icon="orders"
          showBackButton
          onBackPress={goBack}
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search orders..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredOrders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
            <Icon name="orders" size={40} color={colors.textMuted} />
          </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No orders found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Orders will appear here once created'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredOrders}
            renderItem={renderOrderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Order Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Order Details"
      >
            
            {selectedOrder && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Order Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Order ID:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.id}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Customer:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.customer}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Order Date:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.orderDate}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                    <StatusChip status={selectedOrder.status} size="small" />
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Route Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Pickup:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.pickup}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Delivery:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.delivery}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Cargo Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Cargo:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.cargo}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Quantity:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedOrder.quantity}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Financial Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Amount:</Text>
                    <Text style={[styles.detailValue, { color: colors.primary }]}>{formatCurrency(selectedOrder.amount)}</Text>
                  </View>
                </View>
              </ScrollView>
            )}

        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Close"
            variant="ghost"
            onPress={() => setShowDetailsModal(false)}
          />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lifecycleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 4,
  },
  lifecycleBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(212,140,54,0.12)',
  },
  cardActions: {
    marginTop: 12,
    flexDirection: 'row',
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  detailsBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  orderDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyIconWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  modalScroll: {
    marginBottom: 20,
  },
  detailSection: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0DCD5',
  },
  detailSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
});

export default Orders;