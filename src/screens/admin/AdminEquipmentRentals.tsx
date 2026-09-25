import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminOperationsParamList } from '../../types/navigation';
import { Driver, EquipmentRental } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { RentalStatus, advanceRentalStatus, confirmRental, loadAllRentals, rentalStatusLabel } from '../../services/equipmentService';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminEquipmentRentals'>;

type Filter = 'all' | RentalStatus;

const filters: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Requested', value: 'requested' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'In use', value: 'in_use' },
  { label: 'Returned', value: 'returned' },
  { label: 'Cancelled', value: 'cancelled' },
];

const statusActions: RentalStatus[] = ['confirmed', 'delivered', 'in_use', 'returned', 'cancelled'];

const SummaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.summaryValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
};

const AdminEquipmentRentals: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [rentals, setRentals] = useState<EquipmentRental[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<EquipmentRental | null>(null);
  const [operatorId, setOperatorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, driverList] = await Promise.all([loadAllRentals(), dataRepository.getDrivers()]);
      setRentals(all);
      setDrivers(driverList.filter(driver => driver.status !== 'inactive'));
      setSelected(current => (current ? all.find(item => item.id === current.id) ?? null : null));
    } catch (error) {
      console.error('Error loading equipment rentals:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visible = filter === 'all' ? rentals : rentals.filter(item => item.status === filter);
  const selectedDriver = drivers.find(driver => driver.id === operatorId);

  const openDetails = (rental: EquipmentRental) => {
    setSelected(rental);
    setOperatorId(rental.assignedOperatorId ?? '');
  };

  const confirm = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await confirmRental(selected.id, operatorId || undefined);
      await load();
      Alert.alert('Rental confirmed', `${selected.equipmentName} is confirmed and marked as rented.`);
    } catch (error) {
      console.error('Error confirming rental:', error);
      Alert.alert('Confirm failed', 'The rental could not be confirmed. Please check the operator selection.');
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (rental: EquipmentRental, status: RentalStatus) => {
    setBusy(true);
    try {
      await advanceRentalStatus(rental, status, 'Updated by operations');
      await load();
    } catch (error) {
      console.error('Error updating rental status:', error);
      Alert.alert('Update failed', 'The rental status could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading equipment rentals" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Equipment Rentals" subtitle="Review, confirm and progress hire requests" icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ChipGroup items={filters} selectedValues={[filter]} onChange={values => setFilter(values[0] as Filter)} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {visible.length === 0 ? (
          <EmptyState icon="crane" title="No equipment rentals" message="New customer hire requests will appear here for confirmation." />
        ) : (
          visible.map(rental => (
            <TouchableOpacity
              key={rental.id}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Open rental ${rental.id}`}
              onPress={() => openDetails(rental)}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.rentalId, { color: colors.textMuted }]}>{rental.id}</Text>
                  <Text style={[styles.title, { color: colors.text }]}>{rental.equipmentName}</Text>
                </View>
                <StatusBadge status={rentalStatusLabel(rental.status)} />
              </View>
              <Text style={[styles.customer, { color: colors.textSecondary }]}>{`${rental.customerName} / ${rental.startDate} - ${rental.endDate}`}</Text>
              <View style={styles.metaRow}>
                <Text style={[styles.meta, { color: colors.textMuted }]}>{rental.deliveryLocation ?? 'Delivery to be confirmed'}</Text>
                {rental.totalAmount !== undefined ? <Text style={[styles.meta, { color: colors.primary }]}>{formatCurrency(rental.totalAmount)}</Text> : null}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.id} / Rental details` : 'Rental details'} subtitle={selected?.equipmentName}>
        {selected ? (
          <>
            <View style={[styles.summary, { backgroundColor: colors.surfaceLight, borderColor: colors.border }]}>
              <SummaryRow label="Customer" value={`${selected.customerName} / ${selected.customerPhone || 'no phone'}`} />
              <SummaryRow label="Hire period" value={`${selected.startDate} - ${selected.endDate}`} />
              <SummaryRow label="Billing" value={`${selected.billingPeriod} / ${formatCurrency(selected.rate)}`} />
              <SummaryRow label="Delivery" value={selected.deliveryLocation ?? 'To be confirmed'} />
              <SummaryRow label="Site contact" value={selected.siteContactPhone ?? 'Not provided'} />
              <SummaryRow label="Total" value={selected.totalAmount !== undefined ? formatCurrency(selected.totalAmount) : 'Pending'} />
              <SummaryRow label="Status" value={rentalStatusLabel(selected.status)} />
            </View>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>Assign operator</Text>
            <View style={styles.pickerWrap}>
              {drivers.length === 0 ? (
                <Text style={[styles.muted, { color: colors.textSecondary }]}>No active drivers available.</Text>
              ) : (
                drivers.map(driver => (
                  <TouchableOpacity
                    key={driver.id}
                    onPress={() => setOperatorId(driver.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${driver.name}`}
                    style={[styles.pickerRow, { backgroundColor: colors.surfaceLight, borderColor: colors.border }]}
                  >
                    <Icon name="driver" size={18} color={colors.textSecondary} />
                    <Text style={[styles.pickerName, { color: colors.text }]}>{driver.name}</Text>
                    <Icon name="check" size={17} color={operatorId === driver.id ? colors.success : colors.border} />
                  </TouchableOpacity>
                ))
              )}
            </View>
            <Text style={[styles.muted, { color: colors.textSecondary }]}>
              {selectedDriver ? `Operator: ${selectedDriver.name}` : 'Select an operator, then confirm the rental.'}
            </Text>
            {selected.status === 'requested' ? (
              <PrimaryButton title="Confirm Rental" onPress={confirm} loading={busy} icon="check" style={styles.action} />
            ) : null}

            <Text style={[styles.sectionTitle, { color: colors.text }]}>Update status</Text>
            <View style={styles.statusActions}>
              {statusActions.map(status => (
                <TouchableOpacity
                  key={status}
                  disabled={busy || selected.status === status}
                  onPress={() => updateStatus(selected, status)}
                  accessibilityRole="button"
                  accessibilityLabel={`Set status ${rentalStatusLabel(status)}`}
                  style={[styles.statusAction, { backgroundColor: selected.status === status ? colors.primary : colors.surfaceLight, borderColor: colors.border }]}
                >
                  <Text style={[styles.statusActionText, { color: selected.status === status ? colors.surfaceLight : colors.text }]}>{rentalStatusLabel(status)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}
      </BottomSheet>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  rentalId: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  customer: { fontSize: 13, marginTop: 9 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  meta: { fontSize: 12, fontWeight: '600' },
  summary: { borderWidth: 1, borderRadius: 12, padding: 13 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  summaryLabel: { fontSize: 13 },
  summaryValue: { flex: 1, fontSize: 13, fontWeight: '700', textAlign: 'right', marginLeft: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: 18, marginBottom: 8 },
  pickerWrap: { gap: 8 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, padding: 11 },
  pickerName: { flex: 1, fontSize: 14, fontWeight: '600' },
  muted: { fontSize: 12, marginTop: 8, lineHeight: 17 },
  action: { marginTop: 14 },
  statusActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusAction: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9 },
  statusActionText: { fontSize: 12, fontWeight: '700' },
});

export default AdminEquipmentRentals;

