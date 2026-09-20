import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  TransporterFleetParamList,
} from '../../types/navigation';
import { Vehicle } from '../../types/data';
import {
  addFleetVehicle,
  assignDriverToVehicle,
  computeStats,
  deleteFleetVehicle,
  loadTransporterSnapshot,
  TransporterSnapshot,
  updateFleetVehicle,
} from '../../services/transporterService';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { ChipGroup } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader, TruckCard } from './transporterWidgets';

type FleetProps = NativeStackScreenProps<TransporterFleetParamList, 'TFleet'>;

const TAB_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: 'ontrip', label: 'On Trip' },
  { key: 'maintenance', label: 'Maintenance' },
];

const VEHICLE_TYPES = [
  'Truck',
  'Trailer',
  'Flatbed',
  'Reefer',
  'Box Truck',
];

const TransporterFleet: React.FC<FleetProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);
  const [plate, setPlate] = useState('');
  const [type, setType] = useState('Truck');
  const [driver, setDriver] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
    } catch (error) {
      console.error('Error loading fleet:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const stats = useMemo(
    () => (snapshot ? computeStats(snapshot) : null),
    [snapshot]
  );
  const onTripPlates = useMemo(
    () => new Set(stats?.onTripPlates ?? []),
    [stats]
  );

  const vehicles = useMemo(() => {
    const all = snapshot?.vehicles ?? [];
    return all.filter(v => {
      if (tab === 'maintenance') return v.status === 'maintenance';
      if (tab === 'ontrip') return onTripPlates.has(v.number) && v.status !== 'maintenance';
      if (tab === 'available')
        return v.status !== 'maintenance' && !onTripPlates.has(v.number);
      return true;
    });
  }, [snapshot, tab, onTripPlates]);

  const openAdd = () => {
    setEditing(null);
    setPlate('');
    setType('Truck');
    setDriver('');
    setFormError('');
    setModalVisible(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setPlate(v.number);
    setType(v.type);
    setDriver(v.driver);
    setFormError('');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!plate.trim()) {
      setFormError('Enter the truck number plate.');
      return;
    }
    if (!driver.trim()) {
      setFormError('Assign a driver name.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateFleetVehicle(editing.id, {
          number: plate.trim().toUpperCase(),
          type,
          driver: driver.trim(),
        });
      } else {
        await addFleetVehicle(user, {
          number: plate.trim(),
          type,
          driver: driver.trim(),
        });
      }
      setModalVisible(false);
      await load();
    } catch (error) {
      console.error('Failed to save vehicle:', error);
      setFormError('Could not save the vehicle. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteFleetVehicle(target.id);
      await load();
    } catch (error) {
      console.error('Failed to remove vehicle:', error);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="My Fleet"
        subtitle={`${stats?.fleet.all ?? 0} trucks · ${stats?.fleet.available ?? 0} available`}
        rightAction={
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.accent }]}
            onPress={openAdd}
          >
            <Icon name="add" size={20} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />

      <ChipGroup
        options={[
          { key: 'all', label: `All (${stats?.fleet.all ?? 0})` },
          { key: 'available', label: `Available (${stats?.fleet.available ?? 0})` },
          { key: 'ontrip', label: `On Trip (${stats?.fleet.onTrip ?? 0})` },
          { key: 'maintenance', label: `Maintenance (${stats?.fleet.maintenance ?? 0})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <LoadingState message="Loading fleet…" />
      ) : vehicles.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="fleet"
            title={
              tab === 'all' ? 'No trucks in your fleet yet' : 'No trucks in this state'
            }
            message={
              tab === 'all'
                ? 'Add your first truck with the + button — it becomes available for order assignment immediately.'
                : 'Try another tab filter, or add a new truck to the fleet.'
            }
          />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {vehicles.map(v => {
            const onTrip = onTripPlates.has(v.number) && v.status !== 'maintenance';
            const stateLabel = onTrip
              ? 'On Trip'
              : v.status === 'maintenance'
                ? 'Maintenance'
                : 'Available';
            const stateTone = onTrip
              ? ('info' as const)
              : v.status === 'maintenance'
                ? ('warning' as const)
                : ('success' as const);
            return (
              <TruckCard
                key={v.id}
                number={v.number}
                type={v.type}
                driver={v.driver}
                stateLabel={stateLabel}
                stateTone={stateTone}
                onPress={() => openEdit(v)}
              />
            );
          })}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Add / edit vehicle modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {editing ? `Edit Truck ${editing.number}` : 'Add Truck'}
            </Text>
            <FormInput
              label="Number Plate *"
              value={plate}
              onChangeText={setPlate}
              placeholder="e.g. LES-4471"
              autoCapitalize="characters"
              error={formError && !plate ? formError : undefined}
            />
            <Text style={[styles.pickLabel, { color: colors.text }]}>Vehicle type</Text>
            <View style={styles.typeWrap}>
              {VEHICLE_TYPES.map(t => {
                const active = type === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.typeChip,
                      {
                        backgroundColor: active ? colors.primary : colors.background,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setType(t)}
                  >
                    <Text
                      style={[
                        styles.typeChipText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FormInput
              label="Assigned Driver *"
              value={driver}
              onChangeText={setDriver}
              placeholder="e.g. Usman Khan"
              error={formError && plate && !driver ? formError : undefined}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.cancelBtn,
                  { borderColor: colors.border },
                  editing && { borderColor: colors.error },
                ]}
                onPress={() => (editing ? setDeleteTarget(editing) : setModalVisible(false))}
              >
                <Text
                  style={[
                    styles.cancelText,
                    { color: editing ? colors.error : colors.text },
                  ]}
                >
                  {editing ? 'Remove' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Truck'}
                onPress={handleSave}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Remove confirmation */}
      <ConfirmModal
        visible={deleteTarget !== null}
        title="Remove truck?"
        message={
          deleteTarget
            ? `${deleteTarget.number} (${deleteTarget.type}) will be removed from your fleet.`
            : ''
        }
        confirmText="Remove"
        onCancel={() => {
          setDeleteTarget(null);
          if (!modalVisible) return;
        }}
        onConfirm={() => {
          setModalVisible(false);
          handleDelete();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 8,
  },
  pickLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  typeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  typeChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  typeChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
  },
});

export default TransporterFleet;




