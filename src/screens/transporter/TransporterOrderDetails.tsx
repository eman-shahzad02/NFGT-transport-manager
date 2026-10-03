import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Modal, Image, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Order, Trip, Vehicle } from '../../types/data';
import * as ImagePicker from 'expo-image-picker';
import { dataRepository } from '../../services/dataRepository';
import {
  assignableDrivers, assignableVehicles, advanceMyOrderStep, buildTransporterPayments,
  loadTransporterSnapshot, nextStepFor, onTripDriverNames, TransporterSnapshot, validateAssignment,
} from '../../services/transporterService';
import { DRIVER_STEPS, effectiveWorkflowStatus } from '../../services/driverService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PrimaryButton from '../../components/ui/PrimaryButton';
import FormInput from '../../components/forms/FormInput';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { EDDBadge } from '../../components/ui/EddBadge';
import { calculateEDD, formatVariance } from '../../utils/eta';
import ShareButton from '../../components/ui/ShareButton';
import { buildOrderShareText } from '../../utils/whatsappShare';
import { formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterOrderDetails'>;

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={s.infoRow}>
      <Text style={[s.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[s.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
};

const TransporterOrderDetails: React.FC<Props> = ({ route, navigation }) => {
  const { orderId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [busy, setBusy] = useState(false);
  const [stepConfirm, setStepConfirm] = useState<string | null>(null);
  const [assignVisible, setAssignVisible] = useState(false);
  const [assignVehicle, setAssignVehicle] = useState<Vehicle | null>(null);
  const [assignDriverName, setAssignDriverName] = useState('');
  const [assignError, setAssignError] = useState('');
  const [podNotice, setPodNotice] = useState('');
  const edd = useMemo(
    () => (order ? calculateEDD(order, trip) : null),
    [order, trip]
  );

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      setOrder(snap.orders.find(o => o.id === orderId) ?? null);
      setTrip(snap.trips.find(t => t.orderId === orderId) ?? null);
    } catch (error) {
      console.error('Error loading order details:', error);
    } finally {
      setLoading(false);
    }
  }, [user, orderId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const workflow = order ? effectiveWorkflowStatus(order) : 'Order Created';
  const timeline = order?.statusHistory ?? [];
  const payments = useMemo(() => (order ? buildTransporterPayments([order], trip ? [trip] : []) : []), [order, trip]);
  const onTripPlates = useMemo(() => new Set((snapshot?.orders ?? []).filter(o => o.status === 'in-transit').map(o => o.vehicleNumber).filter(Boolean) as string[]), [snapshot]);
  const onTripNames = useMemo(() => onTripDriverNames(snapshot?.orders ?? []), [snapshot]);
  const availableVehicles = useMemo(() => assignableVehicles(snapshot?.vehicles ?? [], onTripPlates), [snapshot, onTripPlates]);
  const availableDrivers = useMemo(() => assignableDrivers(snapshot?.drivers ?? [], onTripNames), [snapshot, onTripNames]);
  const assigned = !!(order?.vehicleNumber && order?.driverName);

  const pushHistory = async (updates: Partial<Order>, statusLabel: string) => {
    if (!order) return;
    const at = new Date().toISOString().slice(0, 16).replace('T', ' ');
    await dataRepository.updateOrder(order.id, { ...updates, statusHistory: [...(order.statusHistory ?? []), { status: statusLabel, at }] });
  };

  const handleAdvance = async () => {
    if (!order) return;
    const step = nextStepFor(order);
    if (!step) return;
    setBusy(true);
    setStepConfirm(null);
    try {
      await advanceMyOrderStep(order, step);
      await pushHistory({}, step.label);
      await load();
    } catch (error) {
      console.error('Failed to advance step:', error);
    } finally {
      setBusy(false);
    }
  };

  const openAssign = () => {
    setAssignError('');
    const first = availableVehicles[0] ?? null;
    setAssignVehicle(first);
    setAssignDriverName(first?.driver ?? availableDrivers[0]?.name ?? '');
    setAssignVisible(true);
  };

  const handleAssign = async () => {
    if (!order || !assignVehicle) return;
    const driver = snapshot?.drivers.find(d => d.name === assignDriverName) ?? null;
    const check = validateAssignment(assignVehicle, driver, snapshot?.orders ?? [], onTripPlates, onTripNames);
    if (!check.ok) { setAssignError(check.error ?? 'Invalid assignment.'); return; }
    setBusy(true);
    try {
      await dataRepository.updateOrder(order.id, { vehicleNumber: assignVehicle.number, driverName: assignDriverName, transporterId: user?.transporterId, transporterName: user?.name });
      await pushHistory({ vehicleNumber: assignVehicle.number, driverName: assignDriverName }, 'Vehicle Assigned');
      setAssignVisible(false);
      await load();
    } catch (error) {
      console.error('Failed to assign:', error);
      setAssignError('Could not save assignment.');
    } finally {
      setBusy(false);
    }
  };

  const uploadPOD = async () => {
    if (!order) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { setPodNotice('Photo library access is required to upload the POD.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6, base64: false });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setBusy(true);
    try {
      await dataRepository.updateOrder(order.id, { podUri: result.assets[0].uri, podAt: new Date().toISOString() });
      await pushHistory({}, 'POD Uploaded');
      setPodNotice('Proof of delivery uploaded.');
      await load();
    } catch (error) {
      console.error('Failed to upload POD:', error);
      setPodNotice('Could not upload the POD.');
    } finally {
      setBusy(false);
    }
  };
  if (loading) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Order Details" />
        <LoadingState message="Loading order…" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[s.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Order Details" rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[s.doneText, { color: colors.primary }]}>Close</Text>
          </TouchableOpacity>
        } />
        <EmptyState icon="orders" title="Order not found" />
      </View>
    );
  }

  const nextStep = nextStepFor(order);

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title={`Order ${order.id}`} subtitle={`${order.customer} · ${order.orderDate}`} rightAction={
        <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
          <Text style={[s.doneText, { color: colors.primary }]}>Done</Text>
        </TouchableOpacity>
      } />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={[s.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={s.heroTop}>
            <Text style={[s.workflow, { color: colors.text }]}>{workflow}</Text>
            <StatusBadge status={order.status} />
          </View>
          <View style={s.routeRow}>
            <View style={s.cityCol}>
              <Text style={[s.cityLabel, { color: colors.textSecondary }]}>From</Text>
              <Text style={[s.city, { color: colors.text }]}>{order.pickup}</Text>
            </View>
            <Icon name="arrow-right" size={18} color={colors.primary} />
            <View style={s.cityCol}>
              <Text style={[s.cityLabel, { color: colors.textSecondary }]}>To</Text>
              <Text style={[s.city, { color: colors.text }]}>{order.delivery}</Text>
            </View>
          </View>
          <Text style={[s.amount, { color: colors.secondary }]}>{formatMoney(order.amount)}</Text>
          {edd?.target ? (
            <Text style={[s.eta, { color: colors.textSecondary }]}>EDD: {edd.display}</Text>
          ) : null}
          {edd?.target && edd.status !== 'Scheduled' && (
            <EDDBadge status={edd.status} detail={formatVariance(edd.varianceMinutes)} />
          )}
        </View>

        <ShareButton
          text={buildOrderShareText(order, edd, trip)}
          label={`Share order ${order.id} on WhatsApp`}
        />

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Trip Lifecycle</Text>
          {DRIVER_STEPS.map((step, idx) => {
            const isActive = workflow === step.workflow;
            const isPast = idx < DRIVER_STEPS.findIndex(st => st.workflow === workflow);
            const color = isPast ? colors.success : isActive ? colors.accent : colors.textMuted;
            return (
              <View key={step.key} style={s.stepRow}>
                <View style={s.stepDotCol}>
                  <View style={[s.stepDot, { backgroundColor: isPast || isActive ? color : colors.border }]}>
                    {isPast && <Icon name="check" size={10} color="#FFFFFF" />}
                  </View>
                  {idx < DRIVER_STEPS.length - 1 && <View style={[s.stepLine, { backgroundColor: isPast ? colors.success : colors.border }]} />}
                </View>
                <View style={s.stepTextCol}>
                  <Text style={[s.stepLabel, { color: isPast || isActive ? colors.text : colors.textMuted }]}>{step.label}</Text>
                  <Text style={[s.stepDesc, { color: colors.textSecondary }]}>{step.description}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Assignment</Text>
          <InfoRow label="Truck" value={order.vehicleNumber ?? 'Not assigned'} />
          <InfoRow label="Driver" value={order.driverName ?? 'Not assigned'} />
          {trip && <InfoRow label="Trip ID" value={trip.id} />}
          {!assigned && <PrimaryButton title="Assign Truck & Driver" onPress={openAssign} style={s.actionBtn} />}
        </View>
        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Proof of Delivery</Text>
          {order.podUri ? (
            <View>
              <Image source={{ uri: order.podUri }} style={s.podImage} resizeMode="cover" />
              <Text style={[s.podText, { color: colors.textSecondary }]}>POD attached{order.podAt ? ` · ${new Date(order.podAt).toLocaleDateString()}` : ''}</Text>
            </View>
          ) : (
            <Text style={[s.podText, { color: colors.textSecondary }]}>{workflow === 'Delivered' ? 'Delivery confirmed. Upload the POD to complete this order.' : 'POD will be uploaded once delivery is confirmed.'}</Text>
          )}
          {workflow === 'Delivered' && !order.podUri && <PrimaryButton title="Upload POD" onPress={uploadPOD} disabled={busy} style={s.actionBtn} />}
          {!!podNotice && <Text style={[s.noticeText, { color: colors.info }]}>{podNotice}</Text>}
        </View>

        {payments.length > 0 && (
          <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[s.cardTitle, { color: colors.text }]}>Payments</Text>
            {payments.map(p => (
              <View key={p.id} style={s.paymentRow}>
                <View style={s.paymentMain}>
                  <Text style={[s.paymentTitle, { color: colors.text }]}>{p.title}</Text>
                  <Text style={[s.paymentMeta, { color: colors.textSecondary }]}>{p.kind} · {p.date}</Text>
                </View>
                <View style={s.paymentRight}>
                  <StatusBadge status={p.status} />
                  <Text style={[s.paymentAmount, { color: colors.secondary }]}>{formatMoney(p.amount)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.cardTitle, { color: colors.text }]}>Activity Timeline</Text>
          {timeline.length === 0 ? (
            <Text style={[s.podText, { color: colors.textSecondary }]}>No activity recorded yet.</Text>
          ) : (
            [...timeline].reverse().map((ev, i) => (
              <View key={`${ev.status}-${ev.at}-${i}`} style={s.timelineRow}>
                <View style={[s.timelineDot, { backgroundColor: colors.accent }]} />
                <View style={s.timelineMain}>
                  <Text style={[s.timelineStatus, { color: colors.text }]}>{ev.status}</Text>
                  <Text style={[s.timelineAt, { color: colors.textMuted }]}>{ev.at}</Text>
                </View>
              </View>
            ))
          )}
        </View>

        {nextStep && <PrimaryButton title={`${nextStep.label} →`} onPress={() => setStepConfirm(nextStep.label)} disabled={busy} style={s.actionBtn} />}
        {order.status === 'in-transit' && (
          <TouchableOpacity style={[s.trackBtn, { borderColor: colors.primary }]} onPress={() => navigation.navigate('TransporterTracking')}>
            <Icon name="tracking" size={16} color={colors.primary} />
            <Text style={[s.trackText, { color: colors.primary }]}>Track Live</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>

      <ConfirmModal visible={stepConfirm !== null} title={`Confirm: ${stepConfirm ?? ''}?`} message="This advances the order to the next lifecycle stage and notifies the shipper." confirmText="Confirm" onCancel={() => setStepConfirm(null)} onConfirm={handleAdvance} />

      <Modal visible={assignVisible} transparent animationType="slide" onRequestClose={() => setAssignVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[s.modalTitle, { color: colors.text }]}>Assign Truck & Driver</Text>
            <Text style={[s.pickLabel, { color: colors.textSecondary }]}>Select an available truck</Text>
            <View style={s.chipWrap}>
              {availableVehicles.map(v => {
                const active = assignVehicle?.id === v.id;
                return (
                  <TouchableOpacity key={v.id} style={[s.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }]} onPress={() => { setAssignVehicle(v); setAssignDriverName(v.driver || assignDriverName); }}>
                    <Text style={[s.chipText, { color: active ? '#FFFFFF' : colors.text }]}>{v.number} · {v.type}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FormInput label="Driver name" value={assignDriverName} onChangeText={setAssignDriverName} placeholder="e.g. Usman Khan" />
            {!!assignError && <Text style={[s.errorText, { color: colors.error }]}>{assignError}</Text>}
            <View style={s.modalActions}>
              <TouchableOpacity style={[s.cancelBtn, { borderColor: colors.border }]} onPress={() => setAssignVisible(false)}>
                <Text style={[s.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton title={busy ? 'Saving…' : 'Confirm'} onPress={handleAssign} disabled={busy || !assignVehicle} style={s.saveBtn} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  hero: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  workflow: { fontSize: 18, fontWeight: '800', flex: 1 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  cityCol: { flex: 1 },
  cityLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  city: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  amount: { fontSize: 20, fontWeight: '800', marginTop: 12 },
  eta: { fontSize: 12.5, marginTop: 4 },
  card: { borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 14, paddingVertical: 6 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', marginTop: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  infoLabel: { fontSize: 13, flexShrink: 0 },
  infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  actionBtn: { marginTop: 10, marginBottom: 6 },
  stepRow: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  stepDotCol: { alignItems: 'center', width: 22 },
  stepDot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, borderRadius: 1, marginVertical: 3 },
  stepTextCol: { flex: 1, paddingBottom: 8 },
  stepLabel: { fontSize: 14, fontWeight: '700' },
  stepDesc: { fontSize: 11.5, marginTop: 1 },
  podImage: { width: '100%', height: 160, borderRadius: 12, marginTop: 6 },
  podText: { fontSize: 13, lineHeight: 18, paddingVertical: 8 },
  noticeText: { fontSize: 12.5, fontWeight: '600', marginTop: 4 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 8 },
  paymentMain: { flex: 1 },
  paymentTitle: { fontSize: 13.5, fontWeight: '700' },
  paymentMeta: { fontSize: 11, marginTop: 1 },
  paymentRight: { alignItems: 'flex-end', gap: 4 },
  paymentAmount: { fontSize: 13.5, fontWeight: '800' },
  timelineRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  timelineDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5 },
  timelineMain: { flex: 1 },
  timelineStatus: { fontSize: 13, fontWeight: '700' },
  timelineAt: { fontSize: 11, marginTop: 1 },
  trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 9, paddingVertical: 11, marginHorizontal: 16, marginTop: 10 },
  trackText: { fontSize: 13.5, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 19, fontWeight: '800' },
  pickLabel: { fontSize: 13, fontWeight: '600', marginTop: 10, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  chipText: { fontSize: 12.5, fontWeight: '700' },
  errorText: { fontSize: 12.5, marginBottom: 6 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 6 },
  cancelBtn: { flex: 1, borderWidth: 1.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center', minHeight: 50 },
  cancelText: { fontSize: 15, fontWeight: '600' },
  saveBtn: { flex: 1 },
});

export default TransporterOrderDetails;

