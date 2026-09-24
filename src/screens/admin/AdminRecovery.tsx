import React, { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { AdminOperationsParamList } from '../../types/navigation';
import { Driver, RecoveryRequest, Vehicle } from '../../types/data';
import { dispatchDriver, loadAllRecoveryRequests, advanceRecoveryStatus, recoveryIssueLabel, recoveryStatusLabel, recoveryTowLabel } from '../../services/recoveryService';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import ChipGroup from '../../components/ui/ChipGroup';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminRecovery'>;
type Filter = 'all' | 'requested' | 'dispatched' | 'en_route' | 'arrived' | 'in_progress' | 'completed' | 'cancelled';

const filters: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' }, { label: 'Requested', value: 'requested' }, { label: 'Dispatched', value: 'dispatched' },
  { label: 'En route', value: 'en_route' }, { label: 'Arrived', value: 'arrived' }, { label: 'In progress', value: 'in_progress' },
  { label: 'Completed', value: 'completed' }, { label: 'Cancelled', value: 'cancelled' },
];

const AdminRecovery: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [requests, setRequests] = useState<RecoveryRequest[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<RecoveryRequest | null>(null);
  const [driverId, setDriverId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [picker, setPicker] = useState<'driver' | 'vehicle' | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, driverList, vehicleList] = await Promise.all([loadAllRecoveryRequests(), dataRepository.getDrivers(), dataRepository.getVehicles()]);
      setRequests(all); setDrivers(driverList); setVehicles(vehicleList);
      setSelected(current => current ? all.find(item => item.id === current.id) ?? null : null);
    } catch (error) { console.error('Error loading recovery operations:', error); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = filter === 'all' ? requests : requests.filter(item => item.status === filter);
  const openDetails = (request: RecoveryRequest) => { setSelected(request); setDriverId(request.assignedDriverId ?? ''); setVehicleId(request.assignedVehicleId ?? ''); };
  const selectedDriver = drivers.find(item => item.id === driverId);
  const selectedVehicle = vehicles.find(item => item.id === vehicleId);

  const dispatch = async () => {
    if (!selected || !driverId || !vehicleId) { Alert.alert('Select driver and vehicle', 'Choose both before dispatching this recovery job.'); return; }
    setBusy(true);
    try { await dispatchDriver(selected.id, driverId, vehicleId); await load(); setSelected(null); Alert.alert('Driver dispatched', `${recoveryIssueLabel(selected.issueType)} job ${selected.id} is now dispatched.`); }
    catch (error) { console.error('Error dispatching recovery:', error); Alert.alert('Dispatch failed', 'Please check the driver and vehicle selection.'); }
    finally { setBusy(false); }
  };

  const updateStatus = async (request: RecoveryRequest, status: RecoveryRequest['status']) => {
    setBusy(true);
    try { await dataRepository.updateRecoveryRequest(request.id, advanceRecoveryStatus(request, status)); await load(); }
    catch (error) { console.error('Error updating recovery status:', error); Alert.alert('Update failed', 'The recovery status could not be updated.'); }
    finally { setBusy(false); }
  };

  if (loading) return <ScreenContainer scrollable={false}><LoadingState message="Loading recovery operations…" /></ScreenContainer>;

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Car Recovery" subtitle="Dispatch and monitor recovery jobs" icon="tow-truck" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <View style={styles.filterWrap}><ChipGroup items={filters} selectedValues={[filter]} onChange={values => setFilter(values[0] as Filter)} /></View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? <EmptyState icon="tow-truck" title="No recovery requests" message="New customer requests will appear here for dispatch." /> : filtered.map(request => <TouchableOpacity key={request.id} onPress={() => openDetails(request)} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Open recovery request ${request.id}`}>
          <View style={styles.rowBetween}><View style={styles.flex}><Text style={[styles.requestId, { color: colors.textMuted }]}>{request.id}</Text><Text style={[styles.title, { color: colors.text }]}>{recoveryIssueLabel(request.issueType)}</Text></View><StatusBadge status={recoveryStatusLabel(request.status)} /></View>
          <Text style={[styles.customer, { color: colors.textSecondary }]}>{request.customerName} · {request.location.address ?? 'UAE location'}</Text>
          <View style={styles.metaRow}><Text style={[styles.meta, { color: colors.textMuted }]}>{recoveryTowLabel(request.towType)}</Text>{request.assignedDriverName && <Text style={[styles.meta, { color: colors.textMuted }]}>{request.assignedDriverName}</Text>}{request.price !== undefined && <Text style={[styles.meta, { color: colors.primary }]}>{formatCurrency(request.price)}</Text>}</View>
        </TouchableOpacity>)}
      </ScrollView>
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={[styles.modalBackdrop, { backgroundColor: `${colors.text}66` }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHeader}>
              <View style={styles.flex}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>{selected?.id} · Recovery details</Text>
                <Text style={[styles.muted, { color: colors.textSecondary }]}>{selected ? recoveryIssueLabel(selected.issueType) : ''}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelected(null)} accessibilityLabel="Close details">
                <Icon name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
              {selected && (
                <>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>Customer: {selected.customerName} · {selected.customerPhone}</Text>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>Pickup: {selected.location.address ?? 'UAE location'}</Text>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>Destination: {selected.destination?.address ?? 'To be confirmed'}</Text>
                  <Text style={[styles.detailText, { color: colors.textSecondary }]}>Recovery: {recoveryTowLabel(selected.towType)}</Text>
                  {selected.price !== undefined && <Text style={[styles.detailText, { color: colors.text }]}>Price: {formatCurrency(selected.price)}</Text>}
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Assign driver and vehicle</Text>
                  <SelectionField label="Driver" value={selectedDriver?.name ?? 'Select driver'} onPress={() => setPicker('driver')} icon="driver" />
                  <SelectionField label="Vehicle" value={selectedVehicle?.number ?? 'Select vehicle'} onPress={() => setPicker('vehicle')} icon="vehicle" />
                  <PrimaryButton title="Dispatch Recovery Job" onPress={dispatch} loading={busy} icon="check" style={styles.action} />
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Update status</Text>
                  <View style={styles.statusActions}>
                    {(['requested', 'dispatched', 'en_route', 'arrived', 'in_progress', 'completed', 'cancelled'] as const).map(status => (
                      <TouchableOpacity
                        key={status}
                        disabled={busy || selected.status === status}
                        onPress={() => updateStatus(selected, status)}
                        style={[styles.statusAction, { backgroundColor: selected.status === status ? colors.primary : colors.surfaceLight, borderColor: colors.border }]}
                      >
                        <Text style={[styles.statusActionText, { color: selected.status === status ? colors.surfaceLight : colors.text }]}>{recoveryStatusLabel(status)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal visible={picker !== null} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <Pressable style={[styles.modalBackdrop, { backgroundColor: `${colors.text}66` }]} onPress={() => setPicker(null)}>
          <Pressable style={[styles.picker, { backgroundColor: colors.surface }]} onPress={() => undefined}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>{picker === 'driver' ? 'Select driver' : 'Select vehicle'}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {(picker === 'driver' ? drivers : vehicles).map(item => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    if (picker === 'driver') setDriverId(item.id);
                    else setVehicleId(item.id);
                    setPicker(null);
                  }}
                  style={[styles.pickerRow, { borderBottomColor: colors.border }]}
                >
                  <Text style={[styles.pickerName, { color: colors.text }]}>{'name' in item ? item.name : `${item.number} · ${item.type}`}</Text>
                  <Icon name="check" size={17} color={(picker === 'driver' ? driverId : vehicleId) === item.id ? colors.success : colors.border} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
};

const SelectionField: React.FC<{ label: string; value: string; onPress: () => void; icon: 'driver' | 'vehicle' }> = ({ label, value, onPress, icon }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.selection, { backgroundColor: colors.surfaceLight, borderColor: colors.border }]}>
      <Icon name={icon} size={18} color={colors.textSecondary} />
      <Text style={[styles.selectionLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.selectionValue, { color: colors.text }]}>{value}</Text>
      <Icon name="chevron-down" size={17} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  filterWrap: { marginBottom: 4 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  requestId: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  customer: { fontSize: 13, marginTop: 9 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  meta: { fontSize: 12, fontWeight: '600' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  muted: { fontSize: 12, marginTop: 3 },
  sheetContent: { paddingTop: 16, paddingBottom: 24 },
  detailText: { fontSize: 13, lineHeight: 21 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: 18, marginBottom: 8 },
  selection: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  selectionLabel: { fontSize: 12, width: 52 },
  selectionValue: { flex: 1, fontSize: 13, fontWeight: '700' },
  action: { marginTop: 8 },
  statusActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusAction: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9 },
  statusActionText: { fontSize: 12, fontWeight: '700' },
  picker: { margin: 20, borderRadius: 16, padding: 16, maxHeight: '70%' },
  pickerTitle: { fontSize: 17, fontWeight: '800', marginBottom: 10 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, paddingVertical: 13 },
  pickerName: { fontSize: 14, fontWeight: '600' },
});

export default AdminRecovery;
