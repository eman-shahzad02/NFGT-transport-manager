import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Driver } from '../../types/data';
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

const DRIVERS_STATUS_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Active', value: 'active' },
  { label: 'Available', value: 'available' },
  { label: 'Inactive', value: 'inactive' },
];

const Drivers: React.FC = () => {
  const { colors } = useTheme();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [filteredDrivers, setFilteredDrivers] = useState<Driver[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [driverToDelete, setDriverToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    license: '',
    status: 'available',
  });

  useEffect(() => {
    loadDrivers();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDrivers();
    }, [])
  );

  useEffect(() => {
    filterDrivers();
  }, [drivers, search, statusFilter]);

  const loadDrivers = async () => {
    try {
      const data = await dataRepository.getDrivers();
      setDrivers(data);
    } catch (error) {
      console.error('Error loading drivers:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterDrivers = () => {
    let filtered = [...drivers];

    if (search) {
      filtered = filtered.filter(
        (driver) =>
          driver.name.toLowerCase().includes(search.toLowerCase()) ||
          driver.phone.toLowerCase().includes(search.toLowerCase()) ||
          driver.license.toLowerCase().includes(search.toLowerCase()) ||
          driver.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((driver) => driver.status === statusFilter);
    }

    setFilteredDrivers(filtered);
  };

  const handleAddDriver = async () => {
    if (!formData.name || !formData.phone || !formData.license || !formData.status) {
      Alert.alert('Validation', 'Please fill in all fields');
      return;
    }

    try {
      await dataRepository.addDriver({
        name: formData.name,
        phone: formData.phone,
        license: formData.license,
        status: formData.status as 'active' | 'available' | 'inactive',
      });

      setShowAddModal(false);
      resetForm();
      loadDrivers();
    } catch (error) {
      console.error('Error adding driver:', error);
      Alert.alert('Error', 'Failed to add driver');
    }
  };

  const handleDeleteDriver = async () => {
    if (!driverToDelete) return;

    try {
      await dataRepository.deleteDriver(driverToDelete);
      setShowDeleteModal(false);
      setDriverToDelete(null);
      loadDrivers();
    } catch (error) {
      console.error('Error deleting driver:', error);
      Alert.alert('Error', 'Failed to delete driver');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      license: '',
      status: 'available',
    });
  };

  const renderDriverItem = ({ item }: { item: Driver }) => (
    <DataCard
      title={item.name}
      subtitle={`${item.id} • ${item.phone}`}
      onPress={() => {
        setSelectedDriver(item);
        setShowDetailsModal(true);
      }}
      rightAction={
        <TouchableOpacity
          onPress={() => {
            setDriverToDelete(item.id);
            setShowDeleteModal(true);
          }}
        >
          <Text style={[styles.deleteIcon, { color: colors.error }]}>
            <Icon name="delete" size={20} color={colors.error} />
          </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.driverDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>License:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.license}</Text>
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
      items={DRIVERS_STATUS_FILTERS}
      selectedValues={[statusFilter]}
      onChange={(values) => setStatusFilter(values[0])}
    />
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading drivers...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <ScreenHeader
          title="Drivers"
          subtitle={`${drivers.length} total driver${drivers.length === 1 ? '' : 's'}`}
          icon="driver"
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search drivers..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredDrivers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
              <Icon name="driver" size={40} color={colors.textMuted} />
            </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No drivers found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Add your first driver to get started'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredDrivers}
            renderItem={renderDriverItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={() => setShowAddModal(true)} accessibilityLabel="Add driver" />
      </View>

      {/* Add Driver BottomSheet */}
      <BottomSheet
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Driver"
      >
        <ScrollView style={styles.modalScroll}>
          <FormInput
            label="Driver Name"
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
            placeholder="Enter driver name"
          />
          
          <FormInput
            label="Phone Number"
            value={formData.phone}
            onChangeText={(text) => setFormData({ ...formData, phone: text })}
            placeholder="Enter phone number"
            keyboardType="phone-pad"
          />
          
          <FormInput
            label="License Number"
            value={formData.license}
            onChangeText={(text) => setFormData({ ...formData, license: text })}
            placeholder="Enter license number"
          />
          
          <View style={styles.pickerContainer}>
            <Text style={[styles.pickerLabel, { color: colors.text }]}>Status</Text>
            <View style={styles.pickerButtons}>
              {['active', 'available', 'inactive'].map((status) => (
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
            title="Add Driver"
            onPress={handleAddDriver}
          />
        </View>
      </BottomSheet>

      {/* Driver Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Driver Details"
      >
        {selectedDriver && (
          <ScrollView style={styles.modalScroll}>
            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Driver Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDriver.id}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Name:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDriver.name}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Phone:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDriver.phone}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>License:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedDriver.license}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                <StatusChip status={selectedDriver.status} size="small" />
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
        title="Delete Driver"
        message="Are you sure you want to delete this driver? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={handleDeleteDriver}
        onCancel={() => {
          setShowDeleteModal(false);
          setDriverToDelete(null);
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
  driverDetails: {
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

export default Drivers;