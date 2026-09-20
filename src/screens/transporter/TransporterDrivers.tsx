import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterFleetParamList } from '../../types/navigation';
import { Driver } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import {
  addFleetDriver,
  driverOperationalStatus,
  loadTransporterSnapshot,
  onTripDriverNames,
  updateFleetDriver,
} from '../../services/transporterService';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import { ChipGroup } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type DriversProps = NativeStackScreenProps<TransporterFleetParamList, 'TransporterDrivers'>;

const TAB_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ontrip', label: 'On Trip' },
  { key: 'available', label: 'Available' },
  { key: 'inactive', label: 'Inactive' },
];

const STATUS_OPTIONS = [
  { key: 'active', label: 'Active' },
  { key: 'available', label: 'Available' },
  { key: 'inactive', label: 'Inactive' },
] as const;

interface DriverForm { name: string; phone: string; license: string; status: 'active' | 'available' | 'inactive'; }
const EMPTY_FORM: DriverForm = { name: '', phone: '', license: '', status: 'active' };

const TransporterDrivers: React.FC<DriversProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [onTrip, setOnTrip] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null);
  const [form, setForm] = useState<DriverForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setDrivers(snap.drivers);
      setOnTrip(onTripDriverNames(snap.orders));
    } catch (error) {
      console.error('Error loading fleet drivers:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visible = useMemo(() => drivers.filter(d => {
    if (filter === 'ontrip') return onTrip.has(d.name);
    if (filter === 'available') return d.status === 'available' && !onTrip.has(d.name);
    if (filter === 'inactive') return d.status === 'inactive';
    return true;
  }), [drivers, filter, onTrip]);

  const openAdd = () => { setEditing(null); setForm(EMPTY_FORM); setFormError(''); setModalVisible(true); };
  const openEdit = (d: Driver) => { setEditing(d); setForm({ name: d.name, phone: d.phone, license: d.license, status: d.status }); setFormError(''); setModalVisible(true); };

  const handleSave = async () => {
    if (!user) return;
    if (!form.name.trim() || !form.phone.trim() || !form.license.trim()) { setFormError('Name, phone and license are required'); return; }
    setSaving(true);
    try {
      if (editing) {
        await updateFleetDriver(editing.id, { name: form.name.trim(), phone: form.phone.trim(), license: form.license.trim(), status: form.status });
      } else {
        const created = await addFleetDriver(user, { name: form.name, phone: form.phone, license: form.license });
        await dataRepository.updateDriver(created.id, { status: form.status });
      }
      setModalVisible(false);
      await load();
    } catch (error) { console.error('Error saving driver:', error); setFormError('Could not save driver. Please try again.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await dataRepository.deleteDriver(deleteTarget.id); setDeleteTarget(null); await load(); }
    catch (error) { console.error('Error deleting driver:', error); }
  };

  const toneStyle = (tone: 'info' | 'success' | 'default') => {
    if (tone === 'info') return { bg: `${colors.info}18`, color: colors.info };
    if (tone === 'success') return { bg: `${colors.success}18`, color: colors.success };
    return { bg: `${colors.textMuted}18`, color: colors.textSecondary };
  };

  const renderItem = ({ item }: { item: Driver }) => {
    const state = driverOperationalStatus(item, onTrip);
    const ts = toneStyle(state.tone);
    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => openEdit(item)}
        activeOpacity={0.8}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardMain}>
            <Text style={[styles.cardName, { color: colors.text }]}>{item.name}</Text>
            <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>
              {item.id} · {item.phone}
            </Text>
            {!!item.license && (
              <Text style={[styles.cardMeta, { color: colors.textSecondary }]}>License {item.license}</Text>
            )}
          </View>
          <View style={[styles.stateChip, { backgroundColor: ts.bg }]}>
            <Text style={[styles.stateChipText, { color: ts.color }]}>{state.label}</Text>
          </View>
        </View>
        <View style={styles.cardFooter}>
          <TouchableOpacity style={[styles.cardAction, { borderColor: colors.border }]} onPress={() => openEdit(item)}>
            <Icon name="edit" size={15} color={colors.textSecondary} />
            <Text style={[styles.cardActionText, { color: colors.textSecondary }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.cardAction, { borderColor: colors.error }]} onPress={() => setDeleteTarget(item)}>
            <Icon name="delete" size={15} color={colors.error} />
            <Text style={[styles.cardActionText, { color: colors.error }]}>Remove</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Driver Management" subtitle="Your driver fleet" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[styles.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />
        <LoadingState message="Loading drivers…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Driver Management"
        subtitle={`${drivers.length} driver${drivers.length === 1 ? '' : 's'} in your fleet`}
        rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[styles.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>}
      />
      <ChipGroup options={TAB_FILTERS} value={filter} onChange={setFilter} />
      <View style={styles.headerActions}>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={openAdd}>
          <Icon name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add Driver</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={visible}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="driver" title="No drivers" message="Add your first driver with the Add Driver button." />}
      />
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{editing ? 'Edit Driver' : 'Add Driver'}</Text>
            <View style={styles.modalBody}>
              <FormInput label="Name *" value={form.name} onChangeText={v => setForm({ ...form, name: v })} placeholder="e.g. Ali Raza" />
              <FormInput label="Phone *" value={form.phone} onChangeText={v => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
              <FormInput label="License *" value={form.license} onChangeText={v => setForm({ ...form, license: v })} placeholder="e.g. LIC-0010" />
              <Text style={[styles.pickLabel, { color: colors.text }]}>Status</Text>
              <View style={styles.statusWrap}>
                {STATUS_OPTIONS.map(o => {
                  const active = form.status === o.key;
                  return (
                    <TouchableOpacity
                      key={o.key}
                      style={[styles.statusChip, { borderColor: colors.border }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                      onPress={() => setForm({ ...form, status: o.key })}
                    >
                      <Text style={[styles.statusChipText, { color: active ? '#FFFFFF' : colors.text }]}>{o.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {!!formError && <Text style={[styles.errorText, { color: colors.error }]}>{formError}</Text>}
              <View style={styles.modalActions}>
                <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setModalVisible(false)}>
                  <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <PrimaryButton title={saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Driver'} onPress={handleSave} disabled={saving} style={styles.saveBtn} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Remove driver?"
        message={deleteTarget ? `${deleteTarget.name} will be removed from your fleet.` : ''}
        confirmText="Remove"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  doneText: { fontSize: 14, fontWeight: '700' },
  headerActions: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingVertical: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  list: { padding: 16, paddingBottom: 96, ...SCREEN_WIDTH },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardMain: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: '700' },
  cardMeta: { fontSize: 12.5, marginTop: 2 },
  stateChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  stateChipText: { fontSize: 11.5, fontWeight: '800' },
  cardFooter: { flexDirection: 'row', gap: 10, marginTop: 12, borderTopWidth: 1, borderTopColor: '#E0DCD5', paddingTop: 10 },
  cardAction: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1.5 },
  cardActionText: { fontSize: 13, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 21, fontWeight: '800', marginBottom: 12 },
  modalBody: { paddingBottom: 8 },
  pickLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  statusWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  statusChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5 },
  statusChipText: { fontSize: 13, fontWeight: '600' },
  errorText: { fontSize: 13, marginBottom: 8 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  cancelBtn: { flex: 1, borderWidth: 1.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  cancelText: { fontSize: 15, fontWeight: '600' },
  saveBtn: { flex: 1 },
});

export default TransporterDrivers;

