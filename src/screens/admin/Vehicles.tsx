import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Vehicle } from '../../types/data';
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

const VEHICLES_STATUS_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Available', value: 'available' },
  { label: 'In-Use', value: 'in-use' },
  { label: 'Maintenance', value: 'maintenance' },
  { label: 'Inactive', value: 'inactive' },
];

const Vehicles: React.FC = () => {
  const { colors } = useTheme();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [filteredVehicles, setFilteredVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    number: '',
    type: '',
    driver: '',
    status: 'available',
  });

  useEffect(() => {
    loadVehicles();
    loadDrivers();
  }, []);

  useEffect(() => {
    filterVehicles();
  }, [vehicles, search, statusFilter]);

  const loadVehicles = async () => {
    try {
      const data = await dataRepository.getVehicles();
      setVehicles(data);
    } catch (error) {
      console.error('Error loading vehicles:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDrivers = async () => {
    try {
      const data = await dataRepository.getDrivers();
      setDrivers(data);
    } catch (error) {
      console.error('Error loading drivers:', error);
    }
  };

  const filterVehicles = () => {
    let filtered = [...vehicles];

    if (search) {
      filtered = filtered.filter(
        (vehicle) =>
          vehicle.number.toLowerCase().includes(search.toLowerCase()) ||
          vehicle.type.toLowerCase().includes(search.toLowerCase()) ||
          vehicle.driver.toLowerCase().includes(search.toLowerCase()) ||
          vehicle.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((vehicle) => vehicle.status === statusFilter);
    }

    setFilteredVehicles(filtered);
  };

  const handleAddVehicle = async () => {
    if (!formData.number || !formData.type || !formData.status) {
      Alert.alert('Validation', 'Please fill in all required fields');
      return;
    }

    try {
      await dataRepository.addVehicle({
        number: formData.number,
        type: formData.type,
        driver: formData.driver || 'Unassigned',
        status: formData.status as 'active' | 'available' | 'maintenance',
      });

      setShowAddModal(false);
      resetForm();
      loadVehicles();
    } catch (error) {
      console.error('Error adding vehicle:', error);
      Alert.alert('Error', 'Failed to add vehicle');
    }
  };

  const handleDeleteVehicle = async () => {
    if (!vehicleToDelete) return;

    try {
      await dataRepository.deleteVehicle(vehicleToDelete);
      setShowDeleteModal(false);
      setVehicleToDelete(null);
      loadVehicles();
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      Alert.alert('Error', 'Failed to delete vehicle');
    }
  };

  const resetForm = () => {
    setFormData({
      number: '',
      type: '',
      driver: '',
      status: 'available',
    });
  };

  const renderVehicleItem = ({ item }: { item: Vehicle }) => (
    <DataCard
      title={item.number}
      subtitle={`${item.id} • ${item.type}`}
      onPress={() => {
        setSelectedVehicle(item);
        setShowDetailsModal(true);
      }}
      rightAction={
        <TouchableOpacity
          onPress={() => {
            setVehicleToDelete(item.id);
            setShowDeleteModal(true);
          }}
        >
          <Text style={[styles.deleteIcon, { color: colors.error }]}>
          <Icon name="delete" size={20} color={colors.error} />
        </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.vehicleDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Driver:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.driver}</Text>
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
      items={VEHICLES_STATUS_FILTERS}
      selectedValues={[statusFilter]}
      onChange={(values) => setStatusFilter(values[0])}
    />
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading vehicles...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <ScreenHeader
          title="Vehicles"
          subtitle={`${vehicles.length} total vehicle${vehicles.length === 1 ? '' : 's'}`}
          icon="vehicle"
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search vehicles..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredVehicles.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
            <Icon name="vehicle" size={40} color={colors.textMuted} />
          </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No vehicles found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Add your first vehicle to get started'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredVehicles}
            renderItem={renderVehicleItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={() => setShowAddModal(true)} accessibilityLabel="Add vehicle" />
      </View>

      {/* Add Vehicle BottomSheet */}
      <BottomSheet
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Vehicle"
      >
        <ScrollView style={styles.modalScroll}>
          <FormInput
            label="Vehicle Number"
            value={formData.number}
            onChangeText={(text) => setFormData({ ...formData, number: text })}
            placeholder="Enter vehicle number (e.g., LEA-102)"
          />
          
          <FormInput
            label="Vehicle Type"
            value={formData.type}
            onChangeText={(text) => setFormData({ ...formData, type: text })}
            placeholder="Enter vehicle type (e.g., Truck, Trailer)"
          />
              
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Assign Driver</Text>
                <View style={styles.pickerButtons}>
                  <TouchableOpacity
                    style={[
                      styles.pickerButton,
                      formData.driver === '' && styles.pickerButtonActive,
                      { 
                        backgroundColor: formData.driver === '' ? colors.primary : colors.background,
                        borderColor: colors.border 
                      }
                    ]}
                    onPress={() => setFormData({ ...formData, driver: '' })}
                  >
                    <Text style={[
                      styles.pickerButtonText,
                      formData.driver === '' && styles.pickerButtonTextActive,
                      { color: formData.driver === '' ? '#FFFFFF' : colors.text }
                    ]}>
                      Unassigned
                    </Text>
                  </TouchableOpacity>
                  {drivers.slice(0, 3).map((driver) => (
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
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Status</Text>
                <View style={styles.pickerButtons}>
                  {['active', 'available', 'maintenance'].map((status) => (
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
            title="Add Vehicle"
            onPress={handleAddVehicle}
          />
        </View>
      </BottomSheet>

      {/* Vehicle Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Vehicle Details"
      >
        {selectedVehicle && (
          <ScrollView style={styles.modalScroll}>
            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Vehicle Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedVehicle.id}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Number:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedVehicle.number}</Text>
              </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Type:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedVehicle.type}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Assigned Driver:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedVehicle.driver}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                    <StatusChip status={selectedVehicle.status} size="small" />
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
        title="Delete Vehicle"
        message="Are you sure you want to delete this vehicle? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={handleDeleteVehicle}
        onCancel={() => {
          setShowDeleteModal(false);
          setVehicleToDelete(null);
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
  vehicleDetails: {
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
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fabText: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: 'bold',
    lineHeight: 32,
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

export default Vehicles;