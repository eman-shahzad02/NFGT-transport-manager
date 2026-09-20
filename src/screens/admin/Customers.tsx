import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Customer } from '../../types/data';
import ScreenContainer from '../../components/ui/ScreenContainer';
import SearchBar from '../../components/ui/SearchBar';
import StatusChip from '../../components/ui/StatusChip';
import DataCard from '../../components/ui/DataCard';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import SecondaryButton from '../../components/ui/SecondaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import Fab from '../../components/ui/Fab';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';

type StatusFilter = 'All' | Customer['status'];

const STATUS_FILTERS: StatusFilter[] = ['All', 'active', 'inactive'];

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  status: 'active' as Customer['status'],
};

/**
 * Admin Customers screen.
 *
 * Relies on the native stack header (title + back button) provided by the
 * More stack in AdminNavigator — no custom in-screen header is rendered here.
 */
const Customers: React.FC = () => {
  const { colors } = useTheme();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  // Reload every time the screen regains focus so customers added from the
  // dashboard quick actions (or any other flow) always show up here.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        try {
          const data = await dataRepository.getCustomers();
          if (active) setCustomers(data);
        } catch (error) {
          console.error('Error loading customers:', error);
        } finally {
          if (active) setLoading(false);
        }
      };
      load();
      return () => {
        active = false;
      };
    }, [])
  );

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !query ||
        c.name.toLowerCase().includes(query) ||
        c.phone.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        c.id.toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [customers, search, statusFilter]);

  const refresh = useCallback(async () => {
    try {
      setCustomers(await dataRepository.getCustomers());
    } catch (error) {
      console.error('Error refreshing customers:', error);
    }
  }, []);

  const openAddModal = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowFormModal(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditing(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      status: customer.status,
    });
    setShowDetailsModal(false);
    setShowFormModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim() || !form.email.trim()) {
      Alert.alert('Validation', 'Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        status: form.status,
      };

      if (editing) {
        await dataRepository.updateCustomer(editing.id, payload);
      } else {
        await dataRepository.addCustomer(payload);
      }

      setShowFormModal(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await refresh();
    } catch (error) {
      console.error('Error saving customer:', error);
      Alert.alert('Error', 'Failed to save customer');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!customerToDelete) return;
    try {
      await dataRepository.deleteCustomer(customerToDelete.id);
      setShowDeleteModal(false);
      setCustomerToDelete(null);
      setSelectedCustomer(null);
      setShowDetailsModal(false);
      await refresh();
    } catch (error) {
      console.error('Error deleting customer:', error);
      Alert.alert('Error', 'Failed to delete customer');
    }
  };

  const renderCustomerItem = ({ item }: { item: Customer }) => (
    <DataCard
      title={item.name}
      subtitle={`${item.id} • ${item.phone}`}
      onPress={() => {
        setSelectedCustomer(item);
        setShowDetailsModal(true);
      }}
      rightAction={
        <TouchableOpacity
          onPress={() => {
            setCustomerToDelete(item);
            setShowDeleteModal(true);
          }}
        >
          <Text style={styles.deleteIcon}>
            <Icon name="delete" size={20} color={colors.error} />
          </Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.customerDetails}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Email:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>
            {item.email || '—'}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Address:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>
            {item.address || '—'}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
          <StatusChip status={item.status} size="small" />
        </View>
      </View>
    </DataCard>
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading customers..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.container}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search customers..."
          onClear={() => setSearch('')}
        />

        <ChipGroup
          items={STATUS_FILTERS.map((s) => ({
            label: s.charAt(0).toUpperCase() + s.slice(1),
            value: s,
          }))}
          selectedValues={[statusFilter]}
          onChange={(values) => setStatusFilter(values[0] as StatusFilter)}
          style={{ paddingHorizontal: 16 }}
        />

        {filteredCustomers.length === 0 ? (
          <EmptyState
            icon="customers"
            title="No customers found"
            message={
              search
                ? 'Try different search terms'
                : 'Add your first customer to get started'
            }
            action={<PrimaryButton title="Add Customer" onPress={openAddModal} />}
          />
        ) : (
          <FlatList
            data={filteredCustomers}
            renderItem={renderCustomerItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Fab icon="add" onPress={openAddModal} accessibilityLabel="Add customer" />
      </View>

      <BottomSheet
        visible={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditing(null);
          setForm(EMPTY_FORM);
        }}
        title={editing ? 'Edit Customer' : 'Add New Customer'}
      >
        <FormInput
          label="Customer Name"
          value={form.name}
          onChangeText={(text) => setForm({ ...form, name: text })}
          placeholder="Enter customer name"
          required
        />
        <FormInput
          label="Phone Number"
          value={form.phone}
          onChangeText={(text) => setForm({ ...form, phone: text })}
          placeholder="Enter phone number"
          keyboardType="phone-pad"
          required
        />
        <FormInput
          label="Email Address"
          value={form.email}
          onChangeText={(text) => setForm({ ...form, email: text })}
          placeholder="Enter email address"
          keyboardType="email-address"
          autoCapitalize="none"
          required
        />
        <FormInput
          label="Address"
          value={form.address}
          onChangeText={(text) => setForm({ ...form, address: text })}
          placeholder="Enter address (optional)"
        />
        <View style={styles.pickerContainer}>
          <Text style={[styles.pickerLabel, { color: colors.text }]}>Status</Text>
          <View style={styles.pickerButtons}>
            {(['active', 'inactive'] as const).map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.pickerButton,
                  {
                    backgroundColor:
                      form.status === status ? colors.primary : colors.background,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => setForm({ ...form, status })}
              >
                <Text
                  style={[
                    styles.pickerButtonText,
                    { color: form.status === status ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Cancel"
            variant="ghost"
            onPress={() => {
              setShowFormModal(false);
              setEditing(null);
              setForm(EMPTY_FORM);
            }}
          />
          <PrimaryButton
            title={editing ? 'Save Changes' : 'Add Customer'}
            onPress={handleSave}
            loading={saving}
          />
        </View>
      </BottomSheet>

      {/* Customer Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Customer Details"
        showClose
      >
        {selectedCustomer && (
          <View style={styles.detailSection}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.id}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Name:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Phone:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.phone}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Email:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {selectedCustomer.email || '—'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Address:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {selectedCustomer.address || '—'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
              <StatusChip status={selectedCustomer.status} />
            </View>
          </View>
        )}

        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Close"
            variant="ghost"
            onPress={() => setShowDetailsModal(false)}
          />
          {selectedCustomer && (
            <PrimaryButton
              title="Edit"
              onPress={() => openEditModal(selectedCustomer)}
            />
          )}
        </View>
      </BottomSheet>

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
  detailSection: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0DCD5',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B6B6B',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    textAlign: 'right',
  },
  pickerContainer: {
    marginBottom: 16,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333333',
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
  pickerButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  deleteIcon: {
    fontSize: 20,
    padding: 4,
  },
  customerDetails: {
    gap: 8,
  },
});

export default Customers;
