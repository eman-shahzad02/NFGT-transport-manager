import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useRoute, RouteProp } from '@react-navigation/native';
import { dataRepository } from '../../services/dataRepository';
import { Trip } from '../../types/data';
import { AdminFleetParamList } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import SearchBar from '../../components/ui/SearchBar';
import ScreenHeader from '../../components/ui/ScreenHeader';
import StatusChip from '../../components/ui/StatusChip';
import DataCard from '../../components/ui/DataCard';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Fab from '../../components/ui/Fab';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';
import SecondaryButton from '../../components/ui/SecondaryButton';

const TRIPS_STATUS_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Pending', value: 'pending' },
  { label: 'In-transit', value: 'in-transit' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const Trips: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<RouteProp<AdminFleetParamList, 'Trips'>>();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [filteredTrips, setFilteredTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(route.params?.status ?? 'All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [tripToDelete, setTripToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    customer: '',
    driver: '',
    vehicle: '',
    pickup: '',
    delivery: '',
    status: 'pending',
  });

  useEffect(() => {
    loadTrips();
    loadReferenceData();
  }, []);

  useEffect(() => {
    filterTrips();
  }, [trips, search, statusFilter]);

  const loadTrips = async () => {
    try {
      const data = await dataRepository.getTrips();
      setTrips(data);
    } catch (error) {
      console.error('Error loading trips:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReferenceData = async () => {
    try {
      const [driversData, vehiclesData, customersData] = await Promise.all([
        dataRepository.getDrivers(),
        dataRepository.getVehicles(),
        dataRepository.getCustomers(),
      ]);
      
      setDrivers(driversData);
      setVehicles(vehiclesData);
      setCustomers(customersData);
    } catch (error) {
      console.error('Error loading reference data:', error);
    }
  };

  const filterTrips = () => {
    let filtered = [...trips];

    if (search) {
      filtered = filtered.filter(
        (trip) =>
          trip.customer.toLowerCase().includes(search.toLowerCase()) ||
          trip.driver.toLowerCase().includes(search.toLowerCase()) ||
          trip.vehicle.toLowerCase().includes(search.toLowerCase()) ||
          trip.pickup.toLowerCase().includes(search.toLowerCase()) ||
          trip.delivery.toLowerCase().includes(search.toLowerCase()) ||
          trip.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((trip) => trip.status === statusFilter);
    }

    setFilteredTrips(filtered);
  };

  const handleAddTrip = async () => {
    if (!formData.customer || !formData.driver || !formData.vehicle || !formData.pickup || !formData.delivery) {
      Alert.alert('Validation', 'Please fill in all required fields');
      return;
    }

    try {
      await dataRepository.addTrip({
        customer: formData.customer,
        driver: formData.driver,
        vehicle: formData.vehicle,
        pickup: formData.pickup,
        delivery: formData.delivery,
        status: formData.status as 'pending' | 'in-transit' | 'completed' | 'cancelled',
      });

      setShowAddModal(false);
      resetForm();
      loadTrips();
    } catch (error) {
      console.error('Error adding trip:', error);
      Alert.alert('Error', 'Failed to add trip');
    }
  };

  const handleDeleteTrip = async () => {
    if (!tripToDelete) return;

    try {
      await dataRepository.deleteTrip(tripToDelete);
      setShowDeleteModal(false);
      setTripToDelete(null);
      loadTrips();
    } catch (error) {
      console.error('Error deleting trip:', error);
      Alert.alert('Error', 'Failed to delete trip');
    }
  };

  const resetForm = () => {
    setFormData({
      customer: '',
      driver: '',
      vehicle: '',
      pickup: '',
      delivery: '',
      status: 'pending',
    });
  };

  const renderTripItem = ({ item }: { item: Trip }) => (
    <DataCard
      title={`${item.pickup} → ${item.delivery}`}
      subtitle={`${item.id} • ${item.customer}`}
      onPress={() => {
        setSelectedTrip(item);
        setShowDetailsModal(true);
      }}
      rightAction={
        <TouchableOpacity
          onPress={() => {
            setTripToDelete(item.id);
            setShowDeleteModal(true);
          }}
        >
          <Text style={[styles.deleteIcon, { color: colors.error }]}>
          <Icon name="delete" size={20} color={colors.error} />
        </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.tripDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Driver:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.driver}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Vehicle:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.vehicle}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
          <StatusChip status={item.status} size="small" />
        </View>
      </View>
    </DataCard>
  );

  const renderFilterChips = () => (
    <ChipGroup
      items={TRIPS_STATUS_FILTERS}
      selectedValues={[statusFilter]}
      onChange={(values) => setStatusFilter(values[0])}
    />
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading trips...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <ScreenHeader
          title="Trips"
          subtitle={`${trips.length} total trip${trips.length === 1 ? '' : 's'}`}
          icon="trips"
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search trips..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredTrips.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
            <Icon name="trips" size={40} color={colors.textMuted} />
          </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No trips found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Add your first trip to get started'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredTrips}
            renderItem={renderTripItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={() => setShowAddModal(true)} accessibilityLabel="Add trip" />
      </View>

      {/* Add Trip BottomSheet */}
      <BottomSheet
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Trip"
      >
        <ScrollView style={styles.modalScroll}>
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Customer</Text>
                <View style={styles.pickerButtons}>
                  {customers.map((customer) => (
                    <TouchableOpacity
                      key={customer.id}
                      style={[
                        styles.pickerButton,
                        formData.customer === customer.name && styles.pickerButtonActive,
                        { 
                          backgroundColor: formData.customer === customer.name ? colors.primary : colors.background,
                          borderColor: colors.border 
                        }
                      ]}
                      onPress={() => setFormData({ ...formData, customer: customer.name })}
                    >
                      <Text style={[
                        styles.pickerButtonText,
                        formData.customer === customer.name && styles.pickerButtonTextActive,
                        { color: formData.customer === customer.name ? '#FFFFFF' : colors.text }
                      ]}>
                        {customer.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Driver</Text>
                <View style={styles.pickerButtons}>
                  {drivers.map((driver) => (
                    <TouchableOpacity
                      key={driver.id}
                      style={[
                        styles.pickerButton,
                        formData.driver === driver.name && styles.pickerButtonActive,
                        { 
                          backgroundColor: formData.driver === driver.name ? colors.primary : colors.background,
                          borderColor: colors.border 
                        }
                      ]}
                      onPress={() => setFormData({ ...formData, driver: driver.name })}
                    >
                      <Text style={[
                        styles.pickerButtonText,
                        formData.driver === driver.name && styles.pickerButtonTextActive,
                        { color: formData.driver === driver.name ? '#FFFFFF' : colors.text }
                      ]}>
                        {driver.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Vehicle</Text>
                <View style={styles.pickerButtons}>
                  {vehicles.map((vehicle) => (
                    <TouchableOpacity
                      key={vehicle.id}
                      style={[
                        styles.pickerButton,
                        formData.vehicle === vehicle.number && styles.pickerButtonActive,
                        { 
                          backgroundColor: formData.vehicle === vehicle.number ? colors.primary : colors.background,
                          borderColor: colors.border 
                        }
                      ]}
                      onPress={() => setFormData({ ...formData, vehicle: vehicle.number })}
                    >
                      <Text style={[
                        styles.pickerButtonText,
                        formData.vehicle === vehicle.number && styles.pickerButtonTextActive,
                        { color: formData.vehicle === vehicle.number ? '#FFFFFF' : colors.text }
                      ]}>
                        {vehicle.number}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              <FormInput
                label="Pickup Location"
                value={formData.pickup}
                onChangeText={(text) => setFormData({ ...formData, pickup: text })}
                placeholder="Enter pickup location"
              />
              
              <FormInput
                label="Delivery Location"
                value={formData.delivery}
                onChangeText={(text) => setFormData({ ...formData, delivery: text })}
                placeholder="Enter delivery location"
              />
              
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Status</Text>
                <View style={styles.pickerButtons}>
                  {['pending', 'in-transit', 'completed', 'cancelled'].map((status) => (
                    <TouchableOpacity
                      key={status}
                      style={[
                        styles.pickerButton,
                        formData.status === status && styles.pickerButtonActive,
                        { 
                          backgroundColor: formData.status === status ? colors.primary : colors.background,
                          borderColor: colors.border 
                        }
                      ]}
                      onPress={() => setFormData({ ...formData, status })}
                    >
                      <Text style={[
                        styles.pickerButtonText,
                        formData.status === status && styles.pickerButtonTextActive,
                        { color: formData.status === status ? '#FFFFFF' : colors.text }
                      ]}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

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
            title="Add Trip"
            onPress={handleAddTrip}
          />
        </View>
      </BottomSheet>

      {/* Trip Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Trip Details"
      >
        {selectedTrip && (
              <ScrollView style={styles.modalScroll}>
                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Trip Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Trip ID:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.id}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Customer:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.customer}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                    <StatusChip status={selectedTrip.status} size="small" />
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Route Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Pickup:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.pickup}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Delivery:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.delivery}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Assignment Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Driver:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.driver}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Vehicle:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTrip.vehicle}</Text>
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

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        visible={showDeleteModal}
        title="Delete Trip"
        message="Are you sure you want to delete this trip? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={handleDeleteTrip}
        onCancel={() => {
          setShowDeleteModal(false);
          setTripToDelete(null);
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 80,
  },
  tripDetails: {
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
    flexWrap: 'wrap',
  },
  pickerButton: {
    flex: 1,
    minWidth: 100,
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

export default Trips;