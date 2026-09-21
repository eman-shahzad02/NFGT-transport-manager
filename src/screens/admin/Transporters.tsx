import React, { useState, useEffect, useCallback } from 'react';
import { formatCurrency } from '../../utils/currency';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { dataRepository } from '../../services/dataRepository';
import { Transporter } from '../../types/data';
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

const TRANSPORTERS_STATUS_FILTERS = [
  { label: 'All', value: 'All' },
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
];

const Transporters: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [filteredTransporters, setFilteredTransporters] = useState<Transporter[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedTransporter, setSelectedTransporter] = useState<Transporter | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transporterToDelete, setTransporterToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    contact: '',
    phone: '',
    email: '',
    city: '',
    documents: '',
    status: 'active',
  });

  useEffect(() => {
    loadTransporters();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadTransporters();
    }, [])
  );

  useEffect(() => {
    filterTransporters();
  }, [transporters, search, statusFilter]);

  const loadTransporters = async () => {
    try {
      const data = await dataRepository.getTransporters();
      setTransporters(data);
    } catch (error) {
      console.error('Error loading transporters:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterTransporters = () => {
    let filtered = [...transporters];

    if (search) {
      filtered = filtered.filter(
        (transporter) =>
          transporter.name.toLowerCase().includes(search.toLowerCase()) ||
          transporter.contact.toLowerCase().includes(search.toLowerCase()) ||
          transporter.phone.toLowerCase().includes(search.toLowerCase()) ||
          transporter.city.toLowerCase().includes(search.toLowerCase()) ||
          transporter.id.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (statusFilter !== 'All') {
      filtered = filtered.filter((transporter) => transporter.status === statusFilter);
    }

    setFilteredTransporters(filtered);
  };

  const handleAddTransporter = async () => {
    if (!formData.name || !formData.phone || !formData.email || !formData.city) {
      Alert.alert('Validation', 'Please fill in all required fields');
      return;
    }

    try {
      await dataRepository.addTransporter({
        name: formData.name,
        contact: formData.contact,
        phone: formData.phone,
        email: formData.email,
        city: formData.city,
        documents: formData.documents,
        status: formData.status as 'active' | 'inactive',
      });

      setShowAddModal(false);
      resetForm();
      loadTransporters();
    } catch (error) {
      console.error('Error adding transporter:', error);
      Alert.alert('Error', 'Failed to add transporter');
    }
  };

  const handleDeleteTransporter = async () => {
    if (!transporterToDelete) return;

    try {
      await dataRepository.deleteTransporter(transporterToDelete);
      setShowDeleteModal(false);
      setTransporterToDelete(null);
      loadTransporters();
    } catch (error) {
      console.error('Error deleting transporter:', error);
      Alert.alert('Error', 'Failed to delete transporter');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      contact: '',
      phone: '',
      email: '',
      city: '',
      documents: '',
      status: 'active',
    });
  };

  const renderTransporterItem = ({ item }: { item: Transporter }) => (
    <DataCard
      title={item.name}
      subtitle={`${item.id} • ${item.city}`}
      onPress={() => {
        setSelectedTransporter(item);
        setShowDetailsModal(true);
      }}
      rightAction={
        <TouchableOpacity
          onPress={() => {
            setTransporterToDelete(item.id);
            setShowDeleteModal(true);
          }}
        >
          <Text style={[styles.deleteIcon, { color: colors.error }]}>
          <Icon name="delete" size={20} color={colors.error} />
        </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.transporterDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Contact:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.contact}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Phone:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]}>{item.phone}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Earnings:</Text>
          <Text style={[styles.detailValue, { color: colors.primary }]}>{formatCurrency((item.earnings || 0))}</Text>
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
      items={TRANSPORTERS_STATUS_FILTERS}
      selectedValues={[statusFilter]}
      onChange={(values) => setStatusFilter(values[0])}
    />
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: colors.text }]}>Loading transporters...</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <ScreenHeader
          title="Transporters"
          subtitle={`${transporters.length} total transporter${transporters.length === 1 ? '' : 's'}`}
          icon="transporter"
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search transporters..."
          onClear={() => setSearch('')}
        />
        
        {renderFilterChips()}

        {filteredTransporters.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
            <Icon name="transporter" size={40} color={colors.textMuted} />
          </View>
            <Text style={[styles.emptyText, { color: colors.text }]}>No transporters found</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {search ? 'Try different search terms' : 'Add your first transporter to get started'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredTransporters}
            renderItem={renderTransporterItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={() => setShowAddModal(true)} accessibilityLabel="Add transporter" />
      </View>

      {/* Add Transporter BottomSheet */}
      <BottomSheet
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Transporter"
      >
        <ScrollView style={styles.modalScroll}>
          <FormInput
            label="Company Name"
            value={formData.name}
            onChangeText={(text) => setFormData({ ...formData, name: text })}
            placeholder="Enter company name"
          />
          
          <FormInput
            label="Contact Person"
            value={formData.contact}
            onChangeText={(text) => setFormData({ ...formData, contact: text })}
            placeholder="Enter contact person name"
          />
              
              <FormInput
                label="Phone Number"
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                placeholder="Enter phone number"
                keyboardType="phone-pad"
              />
              
              <FormInput
                label="Email"
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                placeholder="Enter email address"
                keyboardType="email-address"
              />
              
              <FormInput
                label="City"
                value={formData.city}
                onChangeText={(text) => setFormData({ ...formData, city: text })}
                placeholder="Enter city"
              />
              
              <FormInput
                label="Documents"
                value={formData.documents}
                onChangeText={(text) => setFormData({ ...formData, documents: text })}
                placeholder="Enter document references"
                multiline
                numberOfLines={3}
              />
              
              <View style={styles.pickerContainer}>
                <Text style={[styles.pickerLabel, { color: colors.text }]}>Status</Text>
                <View style={styles.pickerButtons}>
                  {['active', 'inactive'].map((status) => (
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
            title="Add Transporter"
            onPress={handleAddTransporter}
          />
        </View>
      </BottomSheet>

      {/* Transporter Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Transporter Details"
      >
        {selectedTransporter && (
          <ScrollView style={styles.modalScroll}>
            <View style={styles.detailSection}>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Company Information</Text>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.id}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Name:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.name}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Contact:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.contact}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Phone:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.phone}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Email:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.email}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>City:</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.city}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
                <StatusChip status={selectedTransporter.status} size="small" />
              </View>
            </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Financial Information</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Total Earnings:</Text>
                    <Text style={[styles.detailValue, { color: colors.primary }]}>{formatCurrency((selectedTransporter.earnings || 0))}</Text>
                  </View>
                </View>

                <View style={styles.detailSection}>
                  <Text style={[styles.detailSectionTitle, { color: colors.text }]}>Documents</Text>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Document References:</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedTransporter.documents || 'None'}</Text>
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
        title="Delete Transporter"
        message="Are you sure you want to delete this transporter? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={handleDeleteTransporter}
        onCancel={() => {
          setShowDeleteModal(false);
          setTransporterToDelete(null);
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
  transporterDetails: {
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

export default Transporters;