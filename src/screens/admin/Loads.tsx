import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Load, Bid } from '../../types/data';
import { COARSE_BY_WORKFLOW } from '../../constants/orderStatus';
import { AdminOperationsParamList } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import SearchBar from '../../components/ui/SearchBar';
import ScreenHeader from '../../components/ui/ScreenHeader';
import StatusChip from '../../components/ui/StatusChip';
import MoneyText from '../../components/ui/MoneyText';
import DataCard from '../../components/ui/DataCard';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Fab from '../../components/ui/Fab';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';
import SecondaryButton from '../../components/ui/SecondaryButton';
import { useBackNavigation } from '../../hooks/useBackNavigation';

const LOADS_CATEGORY_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Domestic', value: 'Domestic' },
  { label: 'Cross Border', value: 'Cross Border' },
];

/**
 * Presentation-only helper. Loads store `price` as a display string, so numeric
 * amounts are handed to MoneyText while non-numeric labels (e.g. "Contact for
 * price") fall back to plain text. No amount is recalculated here.
 */
const priceAmount = (price?: string | null): number | null => {
  if (!price) return null;
  const match = price.replace(/,/g, '').match(/\d+(\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
};

const Loads: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<RouteProp<AdminOperationsParamList, 'Loads'>>();
  const navigation = useNavigation<NativeStackNavigationProp<AdminOperationsParamList>>();
  const goBack = useBackNavigation(() => navigation.navigate('Operations'));
  const [loads, setLoads] = useState<Load[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [filteredLoads, setFilteredLoads] = useState<Load[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState(route.params?.status ?? 'All');
  const [dateFilter, setDateFilter] = useState(route.params?.date ?? 'All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedLoad, setSelectedLoad] = useState<Load | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loadToDelete, setLoadToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [bidSaving, setBidSaving] = useState(false);

  const [formData, setFormData] = useState({
    from: '',
    to: '',
    date: '',
    truckType: '',
    trucks: '',
    cargo: '',
    category: 'Domestic',
    state: '',
    minPrice: '',
    maxPrice: '',
  });

  useEffect(() => {
    loadLoads();
  }, []);

  useEffect(() => {
    filterLoads();
  }, [loads, search, categoryFilter, statusFilter, dateFilter]);

  const loadLoads = async () => {
    try {
      const [data, bidData] = await Promise.all([dataRepository.getLoads(), dataRepository.getBids()]);
      setLoads(data);
      setBids(bidData);
    } catch (error) {
      console.error('Error loading loads:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Accept a transporter bid -> turns the load into an order (bid lifecycle).
   * Updates the load status to Assigned, marks the bid accepted + others
   * rejected, and records the assignment on the new order.
   */
  const handleAcceptBid = async (bid: Bid) => {
    if (!selectedLoad) return;
    setBidSaving(true);
    try {
      const transporter = (await dataRepository.getTransporters()).find((t) => t.id === bid.transporterId);

      await dataRepository.updateLoad(selectedLoad.id, {
        status: 'Assigned',
        transporterId: bid.transporterId,
        transporterName: transporter?.name ?? bid.transporterName,
        customerId: selectedLoad.customerId,
        customerName: selectedLoad.customerName,
      });

      // Mark the winning bid accepted; reject the rest for this load.
      const allBids = await dataRepository.getBids();
      const updatedBids = allBids.map((b) =>
        b.id === bid.id
          ? { ...b, status: 'accepted' as const }
          : b.loadId === selectedLoad.id && b.status === 'pending'
          ? { ...b, status: 'rejected' as const }
          : b
      );
      await dataRepository.saveBids(updatedBids);

      await dataRepository.addOrder({
        customer: selectedLoad.customerName ?? selectedLoad.customerId ?? 'Customer',
        customerId: selectedLoad.customerId,
        pickup: selectedLoad.from,
        delivery: selectedLoad.to,
        orderDate: new Date().toISOString().slice(0, 10),
        cargo: selectedLoad.cargo,
        quantity: String(selectedLoad.trucks ?? 1),
        amount: bid.amount || selectedLoad.minPrice,
        // `status` is the DERIVED projection of `workflowStatus` (Risk 9).
        status: COARSE_BY_WORKFLOW['Order Created'],
        transporterId: bid.transporterId,
        transporterName: transporter?.name ?? bid.transporterName,
        loadId: selectedLoad.id,
        workflowStatus: 'Order Created',
        statusHistory: [
          { status: 'Order Created', at: new Date().toISOString(), note: `Bid ${bid.id} accepted from ${bid.transporterName}` },
        ],
        paymentStatus: 'pending',
      });

      await dataRepository.addNotification({
        userId: selectedLoad.customerId ?? 'customer',
        userRole: 'customer',
        title: 'Bid Accepted',
        message: `Your load ${selectedLoad.id} was assigned to ${transporter?.name ?? bid.transporterName}.`,
        type: 'success',
        entityType: 'load',
        entityId: selectedLoad.id,
        isRead: false,
        createdAt: new Date().toISOString(),
      });

      setShowDetailsModal(false);
      setSelectedLoad(null);
      Alert.alert('Bid Accepted', 'Order created from the accepted bid. It is now visible in Orders.');
      loadLoads();
    } catch (error) {
      console.error('Error accepting bid:', error);
      Alert.alert('Failed', 'Could not accept the bid. Please retry.');
    } finally {
      setBidSaving(false);
    }
  };

  const loadBidsFor = (loadId: string) => bids.filter((b) => b.loadId === loadId);

  const filterLoads = () => {
    let filtered = [...loads];

    if (search) {
      filtered = filtered.filter(
        (load) =>
          load.from.toLowerCase().includes(search.toLowerCase()) ||
          load.to.toLowerCase().includes(search.toLowerCase()) ||
          load.cargo.toLowerCase().includes(search.toLowerCase()) ||
          load.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (categoryFilter !== 'All') {
      filtered = filtered.filter((load) => load.category === categoryFilter);
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((load) => load.status === statusFilter);
    }

    // Apply date filter
    if (dateFilter === 'today') {
      const today = new Date().toISOString().slice(0, 10);
      filtered = filtered.filter((load) => (load.pickupDate ?? load.date ?? '').slice(0, 10) === today);
    } else if (dateFilter === 'upcoming') {
      const today = new Date().toISOString().slice(0, 10);
      filtered = filtered.filter((load) => (load.pickupDate ?? load.date ?? '').slice(0, 10) >= today);
    }

    setFilteredLoads(filtered);
  };

  const handleAddLoad = async () => {
    if (!formData.from || !formData.to || !formData.truckType || !formData.cargo) {
      Alert.alert('Validation', 'Please fill in all required fields');
      return;
    }

    try {
      const priceRange = formData.minPrice && formData.maxPrice 
        ? `${formData.minPrice} - ${formData.maxPrice}`
        : 'Contact for price';
      
      await dataRepository.addLoad({
        from: formData.from,
        to: formData.to,
        date: formData.date || new Date().toLocaleDateString(),
        price: priceRange,
        minPrice: Number(formData.minPrice) || 0,
        truckType: formData.truckType,
        trucks: Number(formData.trucks) || 1,
        cargo: formData.cargo,
        category: formData.category as 'Domestic' | 'Cross Border',
        state: formData.from,
        status: 'Available',
      });

      setShowAddModal(false);
      resetForm();
      loadLoads();
    } catch (error) {
      console.error('Error adding load:', error);
      Alert.alert('Error', 'Failed to add load');
    }
  };

  const handleDeleteLoad = async () => {
    if (!loadToDelete) return;

    try {
      await dataRepository.deleteLoad(loadToDelete);
      setShowDeleteModal(false);
      setLoadToDelete(null);
      loadLoads();
    } catch (error) {
      console.error('Error deleting load:', error);
      Alert.alert('Error', 'Failed to delete load');
    }
  };

  const resetForm = () => {
    setFormData({
      from: '',
      to: '',
      date: '',
      truckType: '',
      trucks: '',
      cargo: '',
      category: 'Domestic',
      state: '',
      minPrice: '',
      maxPrice: '',
    });
  };

  const renderLoadItem = ({ item }: { item: Load }) => {
    const pendingBids = loadBidsFor(item.id).filter((b) => b.status === 'pending');
    const priceValue = item.minPrice > 0 ? item.minPrice : priceAmount(item.price);
    return (
      <DataCard
        title={`${item.from} → ${item.to}`}
        subtitle={`${item.date} • ${item.truckType}`}
        onPress={() => {
          setSelectedLoad(item);
          setShowDetailsModal(true);
        }}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              setLoadToDelete(item.id);
              setShowDeleteModal(true);
            }}
          >
            <Text style={[styles.deleteIcon, { color: colors.error }]}>
              <Icon name="delete" size={20} color={colors.error} />
            </Text>
          </TouchableOpacity>
        }
      >
        <View style={styles.loadDetails}>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Cargo:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{item.cargo}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Trucks:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{item.trucks}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Price:</Text>
            {priceValue !== null ? (
              <MoneyText amount={priceValue} currency="Rs" size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.detailValue, { color: colors.primary }]}>{item.price}</Text>
            )}
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
            <StatusChip status={item.status} size="small" />
          </View>
          {pendingBids.length > 0 && (
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Bids:</Text>
              <Text style={[styles.detailValue, { color: colors.accent, fontWeight: '700' }]}>
                {pendingBids.length} pending
              </Text>
            </View>
          )}
        </View>
      </DataCard>
    );
  };

  const renderFilterChips = () => (
    <ChipGroup
      items={LOADS_CATEGORY_FILTERS}
      selectedValues={[categoryFilter]}
      onChange={(values) => setCategoryFilter(values[0] ?? 'All')}
    />
  );

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading loads...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.container}>
        <ScreenHeader
          title="Load Board"
          subtitle={`${loads.length} load${loads.length === 1 ? '' : 's'} posted`}
          icon="loads"
          showBackButton
          onBackPress={goBack}
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search loads..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredLoads.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
              <Icon name="loads" size={40} color={colors.textMuted} />
            </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No loads found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Add your first load to get started'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredLoads}
            renderItem={renderLoadItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={() => setShowAddModal(true)} accessibilityLabel="Add load" />
      </View>

      {/* Add Load BottomSheet */}
      <BottomSheet
        visible={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title="Add New Load"
      >
        <View>
          <FormInput
            label="From Location"
            value={formData.from}
            onChangeText={(text) => setFormData({ ...formData, from: text, state: text })}
            placeholder="Enter pickup location"
          />
              
              <FormInput
            label="To Location"
            value={formData.to}
            onChangeText={(text) => setFormData({ ...formData, to: text })}
            placeholder="Enter delivery location"
          />

          <FormInput
            label="Date"
            value={formData.date}
            onChangeText={(text) => setFormData({ ...formData, date: text })}
            placeholder="Enter date"
          />

          <FormInput
            label="Truck Type"
            value={formData.truckType}
            onChangeText={(text) => setFormData({ ...formData, truckType: text })}
            placeholder="Enter truck type"
          />

          <FormInput
            label="Number of Trucks"
            value={formData.trucks}
            onChangeText={(text) => setFormData({ ...formData, trucks: text })}
            placeholder="Enter number of trucks"
            keyboardType="numeric"
          />

          <FormInput
            label="Cargo Description"
            value={formData.cargo}
            onChangeText={(text) => setFormData({ ...formData, cargo: text })}
            placeholder="Enter cargo description"
            multiline
            numberOfLines={3}
          />

          <View style={styles.pickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.text }]}>Category</Text>
            <View style={styles.pickerButtons}>
              {['Domestic', 'Cross Border'].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.pickerButton,
                    formData.category === cat && styles.pickerButtonActive,
                    {
                      backgroundColor: formData.category === cat ? colors.primary : colors.background,
                      borderColor: colors.border
                    }
                  ]}
                  onPress={() => setFormData({ ...formData, category: cat as 'Domestic' | 'Cross Border' })}
                >
                  <Text style={[
                    styles.pickerButtonText,
                    formData.category === cat && styles.pickerButtonTextActive,
                    { color: formData.category === cat ? '#FFFFFF' : colors.text }
                  ]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <FormInput
            label="Min Price"
            value={formData.minPrice}
            onChangeText={(text) => setFormData({ ...formData, minPrice: text })}
            placeholder="Enter minimum price"
            keyboardType="numeric"
          />

          <FormInput
            label="Max Price"
            value={formData.maxPrice}
            onChangeText={(text) => setFormData({ ...formData, maxPrice: text })}
            placeholder="Enter maximum price"
            keyboardType="numeric"
          />
        </View>

        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Cancel"
            variant="outline"
            onPress={() => {
              setShowAddModal(false);
              resetForm();
            }}
          />
          <PrimaryButton
            title="Add Load"
            onPress={handleAddLoad}
          />
        </View>
      </BottomSheet>

      {/* Load Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Load Details"
      >
        {selectedLoad && (
          <ScrollView style={styles.modalScroll}>
            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Route Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>From:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.from}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>To:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.to}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Date:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.date}</Text>
              </View>
            </View>

            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Load Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.id}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                <StatusChip status={selectedLoad.status} size="small" />
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Category:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.category}</Text>
              </View>
            </View>

            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Vehicle Requirements</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Truck Type:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.truckType}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Trucks Needed:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.trucks}</Text>
              </View>
            </View>

            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Cargo Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Cargo:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedLoad.cargo}</Text>
              </View>
            </View>

            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Pricing</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Price Range:</Text>
                {priceAmount(selectedLoad.price) !== null ? (
                  <MoneyText
                    amount={priceAmount(selectedLoad.price) as number}
                    currency="Rs"
                    size="small"
                    color={colors.primary}
                  />
                ) : (
                  <Text style={[styles.detailValue, { color: colors.primary }]}>{selectedLoad.price}</Text>
                )}
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Minimum Price:</Text>
                <MoneyText amount={selectedLoad.minPrice} currency="Rs" size="small" />
              </View>
            </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Bids & Quotations</Text>
                  {selectedLoad.status === 'Assigned' ? (
                    <Text style={[styles.detailLabel, { color: colors.success }]}>
                      Awarded to {selectedLoad.transporterName ?? 'transporter'}
                    </Text>
                  ) : loadBidsFor(selectedLoad.id).length === 0 ? (
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                      No bids received yet.
                    </Text>
                  ) : (
                    loadBidsFor(selectedLoad.id).map((bid) => (
                      <View key={bid.id} style={[styles.bidCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <View style={styles.detailRow}>
                          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Transporter</Text>
                          <Text style={[styles.detailValue, { color: colors.text }]}>{bid.transporterName}</Text>
                        </View>
                        <View style={styles.detailRow}>
                          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Amount</Text>
                          <MoneyText amount={bid.amount} currency="Rs" size="small" color={colors.primary} weight="bold" />
                        </View>
                        {typeof bid.etaDays === 'number' && (
                          <View style={styles.detailRow}>
                            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ETA</Text>
                            <Text style={[styles.detailValue, { color: colors.text }]}>{bid.etaDays} days</Text>
                          </View>
                        )}
                        {bid.message ? (
                          <Text style={[styles.detailLabel, { color: colors.textSecondary, marginVertical: 4 }]} numberOfLines={3}>
                            {bid.message}
                          </Text>
                        ) : null}
                        <StatusChip status={bid.status} size="small" />
                        {bid.status === 'pending' && (
                          <PrimaryButton
                            title={bidSaving ? 'Accepting…' : 'Accept Bid & Create Order'}
                            icon="check-circle"
                            onPress={() => handleAcceptBid(bid)}
                            loading={bidSaving}
                            style={{ marginTop: 10 }}
                          />
                        )}
                      </View>
                    ))
                  )}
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

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        visible={showDeleteModal}
        title="Delete Load"
        message="Are you sure you want to delete this load? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={handleDeleteLoad}
        onCancel={() => {
          setShowDeleteModal(false);
          setLoadToDelete(null);
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bidCard: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    gap: 6,
  },
  listContent: {
    padding: 16,
    paddingBottom: 80,
  },
  loadDetails: {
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
  deleteIcon: {
    fontSize: 20,
    padding: 4,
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
  pickerContainer: {
    marginBottom: 16,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  pickerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  pickerButtonActive: {
    // Styles are set inline
  },
  pickerButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  pickerButtonTextActive: {
    // Styles are set inline
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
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
});

export default Loads;