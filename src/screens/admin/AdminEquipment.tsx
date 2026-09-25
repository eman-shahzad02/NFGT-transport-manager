import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminOperationsParamList } from '../../types/navigation';
import { Equipment } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import { EquipmentCategory, equipmentCategoryLabel } from '../../services/equipmentService';
import { formatCurrency } from '../../utils/currency';
import { validateAmount } from '../../utils/validation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import BottomSheet from '../../components/ui/BottomSheet';
import ChipGroup from '../../components/ui/ChipGroup';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import SecondaryButton from '../../components/ui/SecondaryButton';
import StatusBadge from '../../components/ui/StatusBadge';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminEquipment'>;

const categoryOptions: { label: string; value: EquipmentCategory }[] = [
  { label: 'Crane', value: 'crane' },
  { label: 'Lowbed', value: 'lowbed' },
  { label: 'Trailer', value: 'trailer' },
  { label: 'Forklift', value: 'forklift' },
  { label: 'Flatbed', value: 'flatbed' },
  { label: 'Other', value: 'other' },
];

const statusOptions: { label: string; value: Equipment['status'] }[] = [
  { label: 'Available', value: 'available' },
  { label: 'Rented', value: 'rented' },
  { label: 'Maintenance', value: 'maintenance' },
  { label: 'Inactive', value: 'inactive' },
];

const emptyForm = {
  name: '',
  category: 'crane' as EquipmentCategory,
  plateOrSerial: '',
  capacity: '',
  operatorRequired: true,
  status: 'available' as Equipment['status'],
  dailyRate: '',
  weeklyRate: '',
  monthlyRate: '',
  notes: '',
};


const AdminEquipment: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await dataRepository.getEquipment();
      setEquipment(list.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error('Error loading equipment:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (item: Equipment) => {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      plateOrSerial: item.plateOrSerial ?? '',
      capacity: item.capacity ?? '',
      operatorRequired: item.operatorRequired,
      status: item.status,
      dailyRate: String(item.dailyRate),
      weeklyRate: item.weeklyRate !== undefined ? String(item.weeklyRate) : '',
      monthlyRate: item.monthlyRate !== undefined ? String(item.monthlyRate) : '',
      notes: item.notes ?? '',
    });
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) { Alert.alert('Name required', 'Enter the equipment name.'); return; }
    const rateError = validateAmount(form.dailyRate, 'Daily rate');
    if (rateError) { Alert.alert('Check the rate', rateError); return; }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        plateOrSerial: form.plateOrSerial.trim() || undefined,
        capacity: form.capacity.trim() || undefined,
        operatorRequired: form.operatorRequired,
        status: form.status,
        dailyRate: Number(form.dailyRate.replace(/[^0-9.]/g, '')),
        weeklyRate: form.weeklyRate.trim() ? Number(form.weeklyRate.replace(/[^0-9.]/g, '')) : undefined,
        monthlyRate: form.monthlyRate.trim() ? Number(form.monthlyRate.replace(/[^0-9.]/g, '')) : undefined,
        notes: form.notes.trim() || undefined,
      };
      if (editing) {
        await dataRepository.updateEquipment(editing.id, payload);
      } else {
        await dataRepository.addEquipment({ ...payload, createdAt: new Date().toISOString() });
      }
      setFormOpen(false);
      await load();
    } catch (error) {
      console.error('Error saving equipment:', error);
      Alert.alert('Save failed', 'The equipment record could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    try {
      await dataRepository.deleteEquipment(target.id);
      await load();
    } catch (error) {
      console.error('Error deleting equipment:', error);
      Alert.alert('Delete failed', 'The equipment record could not be deleted.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading equipment" />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader title="Equipment Rental" subtitle="Hire fleet catalog" icon="crane" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PrimaryButton title="Add Equipment" onPress={openCreate} icon="add" style={styles.addButton} />
        {equipment.length === 0 ? (
          <EmptyState icon="crane" title="No equipment" message="Add the first hire machine to open the rental catalog." />
        ) : (
          equipment.map(item => (
            <View key={item.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={[styles.itemId, { color: colors.textMuted }]}>{item.id}</Text>
                  <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {`${equipmentCategoryLabel(item.category)}${item.capacity ? ` / ${item.capacity}` : ''}`}
                  </Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View style={[styles.rateRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.rate, { color: colors.primary }]}>{`${formatCurrency(item.dailyRate)} / day`}</Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>{item.operatorRequired ? 'Operator required' : 'Self-operated'}</Text>
              </View>
              <View style={styles.actions}>
                <SecondaryButton title="Edit" variant="outline" size="small" icon="edit" onPress={() => openEdit(item)} />
                <SecondaryButton title="Delete" variant="outline" size="small" icon="delete" onPress={() => setDeleteTarget(item)} />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Equipment' : 'Add Equipment'} subtitle="Hire catalog details">
        <FormInput label="Name" required value={form.name} onChangeText={text => setForm({ ...form, name: text })} placeholder="e.g. 50 Ton Mobile Crane" autoCapitalize="words" />
        <Text style={[styles.label, { color: colors.text }]}>Category</Text>
        <ChipGroup items={categoryOptions} selectedValues={[form.category]} onChange={values => setForm({ ...form, category: values[0] as EquipmentCategory })} />
        <FormInput label="Plate / serial" value={form.plateOrSerial} onChangeText={text => setForm({ ...form, plateOrSerial: text })} placeholder="e.g. MCR-5001" autoCapitalize="characters" />
        <FormInput label="Capacity" value={form.capacity} onChangeText={text => setForm({ ...form, capacity: text })} placeholder="e.g. 50 Ton or 40ft" />
        <FormInput label="Daily rate" required value={form.dailyRate} onChangeText={text => setForm({ ...form, dailyRate: text })} placeholder="e.g. 2800" keyboardType="numeric" />
        <FormInput label="Weekly rate (optional)" value={form.weeklyRate} onChangeText={text => setForm({ ...form, weeklyRate: text })} placeholder="e.g. 16800" keyboardType="numeric" />
        <FormInput label="Monthly rate (optional)" value={form.monthlyRate} onChangeText={text => setForm({ ...form, monthlyRate: text })} placeholder="e.g. 56000" keyboardType="numeric" />
        <Text style={[styles.label, { color: colors.text }]}>Status</Text>
        <ChipGroup items={statusOptions} selectedValues={[form.status]} onChange={values => setForm({ ...form, status: values[0] as Equipment['status'] })} />
        <View style={[styles.toggleRow, { borderColor: colors.border, backgroundColor: colors.surfaceLight }]}>
          <Icon name="driver" size={18} color={colors.textSecondary} />
          <Text style={[styles.toggleLabel, { color: colors.text }]}>Operator required</Text>
          <Switch value={form.operatorRequired} onValueChange={value => setForm({ ...form, operatorRequired: value })} trackColor={{ true: colors.primary, false: colors.border }} />
        </View>
        <FormInput label="Notes" value={form.notes} onChangeText={text => setForm({ ...form, notes: text })} placeholder="Deployment notes" multiline numberOfLines={3} />
        <View style={styles.sheetActions}>
          <SecondaryButton title="Cancel" variant="outline" onPress={() => setFormOpen(false)} />
          <PrimaryButton title={editing ? 'Save Changes' : 'Add Equipment'} onPress={save} loading={busy} icon="check" />
        </View>
      </BottomSheet>

      <ConfirmModal
        visible={!!deleteTarget}
        title="Delete Equipment"
        message={`Delete ${deleteTarget?.name ?? 'this equipment'} from the hire catalog? Existing rental records are kept.`}
        confirmText="Delete"
        cancelText="Cancel"
        type="danger"
        onConfirm={remove}
        onCancel={() => setDeleteTarget(null)}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  addButton: { marginBottom: 16 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 12 },
  itemId: { fontSize: 12, fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  meta: { fontSize: 12, marginTop: 4 },
  rateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, marginTop: 12, paddingTop: 12 },
  rate: { fontSize: 14, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16, marginTop: 16 },
  toggleLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  sheetActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
});

export default AdminEquipment;

