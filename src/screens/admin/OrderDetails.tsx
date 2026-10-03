import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { formatCurrency } from '../../utils/currency';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  Alert,
  Platform,
  DimensionValue,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import { dataRepository } from '../../services/dataRepository';
import { LOCALE } from '../../constants/locale';
import {
  buildTaxInvoiceDraft,
  invoiceDocumentTitle,
  invoiceVatBreakdown,
  vatRateLabel,
} from '../../services/invoiceService';
import {
  Order,
  Driver,
  Vehicle,
  Transporter,
  Invoice,
  CompanySettings,
  Document,
  Trip,
  Notification,
  StatusEvent,
  OrderWorkflowStatus,
} from '../../types/data';
import { AdminMoreParamList } from '../../types/navigation';
import {
  ORDER_STATUS_FLOW,
  TRIP_BY_WORKFLOW,
  workflowIndex,
  workflowProgressPct,
} from '../../constants/orderStatus';
import {
  effectiveWorkflowStatus,
  transition,
} from '../../services/orderTransition';
import * as ImagePicker from 'expo-image-picker';
import ScreenContainer from '../../components/ui/ScreenContainer';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import { EDDBadge } from '../../components/ui/EddBadge';
import { calculateEDD } from '../../utils/eta';

/** Append a status-history entry to an order and apply a patch. */
const pushHistory = async (
  repoOrderId: string,
  patch: Partial<Order>,
  status: string,
  note?: string
): Promise<void> => {
  const current = await dataRepository.getOrderById(repoOrderId);
  if (!current) return;
  const entry: StatusEvent = { status, at: new Date().toISOString(), note };
  const history = [...(current.statusHistory ?? []), entry];
  await dataRepository.updateOrder(repoOrderId, { ...patch, statusHistory: history });
};

/** Create a user-scoped notification (no-op when the user id is unknown). */
const notify = async (
  userId: string | undefined,
  userRole: Notification['userRole'],
  title: string,
  message: string,
  type: Notification['type'],
  entityType?: string,
  entityId?: string,
  action?: string
): Promise<void> => {
  if (!userId) return;
  await dataRepository.addNotification({
    userId,
    userRole,
    title,
    message,
    type,
    entityType,
    entityId,
    isRead: false,
    createdAt: new Date().toISOString(),
    action,
  });
};
type OrderDetailsRouteProp = RouteProp<AdminMoreParamList, 'OrderDetails'>;

interface EntityPickerModalProps {
  visible: boolean;
  kind: 'transporter' | 'driver' | 'vehicle' | null;
  transporters: Transporter[];
  drivers: Driver[];
  vehicles: Vehicle[];
  onSelectTransporter: (t: Transporter) => void;
  onSelectDriver: (d: Driver) => void;
  onSelectVehicle: (v: Vehicle) => void;
  onClose: () => void;
}

const EntityPickerModal: React.FC<EntityPickerModalProps> = ({
  visible,
  kind,
  transporters,
  drivers,
  vehicles,
  onSelectTransporter,
  onSelectDriver,
  onSelectVehicle,
  onClose,
}) => {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          <Text style={[styles.modalTitle, { color: colors.text }]}>
            {kind === 'transporter' ? 'Select Transporter' : kind === 'driver' ? 'Select Driver' : 'Select Vehicle'}
          </Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {kind === 'transporter' &&
              transporters.map((t) => (
                <TouchableOpacity key={t.id} style={[styles.pickerRow, { borderColor: colors.border }]} onPress={() => onSelectTransporter(t)}>
                  <Icon name="transporter" size={18} color={colors.primary} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.pickerName, { color: colors.text }]}>{t.name}</Text>
                    <Text style={[styles.pickerSub, { color: colors.textMuted }]}>{t.city} · {t.phone}</Text>
                  </View>
                  <StatusBadge status={t.status} />
                </TouchableOpacity>
              ))}
            {kind === 'driver' &&
              drivers.map((d) => (
                <TouchableOpacity key={d.id} style={[styles.pickerRow, { borderColor: colors.border }]} onPress={() => onSelectDriver(d)}>
                  <Icon name="driver" size={18} color={colors.primary} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.pickerName, { color: colors.text }]}>{d.name}</Text>
                    <Text style={[styles.pickerSub, { color: colors.textMuted }]}>{d.phone} · {d.license}</Text>
                  </View>
                  <StatusBadge status={d.status} />
                </TouchableOpacity>
              ))}
            {kind === 'vehicle' &&
              vehicles.map((v) => (
                <TouchableOpacity key={v.id} style={[styles.pickerRow, { borderColor: colors.border }]} onPress={() => onSelectVehicle(v)}>
                  <Icon name="vehicle" size={18} color={colors.primary} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.pickerName, { color: colors.text }]}>{v.number}</Text>
                    <Text style={[styles.pickerSub, { color: colors.textMuted }]}>{v.type} · {v.driver || 'No driver'}</Text>
                  </View>
                  <StatusBadge status={v.status} />
                </TouchableOpacity>
              ))}
          </ScrollView>
          <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background }]} onPress={onClose}>
            <Text style={[styles.modalCloseText, { color: colors.text }]}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};


const OrderDetails: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<OrderDetailsRouteProp>();
  const navigation = useNavigation();
  const { id } = route.params;

  const [order, setOrder] = useState<Order | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [company, setCompany] = useState<CompanySettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // modal state
  const [cancelModal, setCancelModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [disputeModal, setDisputeModal] = useState(false);
  const [pickerFor, setPickerFor] = useState<null | 'transporter' | 'driver' | 'vehicle'>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [disputeText, setDisputeText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [o, invs, docs, trips, drvs, vehs, trps, settings] = await Promise.all([
        dataRepository.getOrderById(id),
        dataRepository.getInvoices(),
        dataRepository.getDocuments(),
        dataRepository.getTrips(),
        dataRepository.getDrivers(),
        dataRepository.getVehicles(),
        dataRepository.getTransporters(),
        dataRepository.getCompanySettings(),
      ]);
      setOrder(o ?? null);
      if (o) {
        setInvoice(invs.find((i) => i.orderId === o.id) ?? null);
        setDocuments(docs.filter((d) => d.entityType === 'order' && d.entityId === o.id));
        setTrip(trips.find((t) => t.orderId === o.id) ?? null);
      }
      setDrivers(drvs);
      setVehicles(vehs);
      setTransporters(trps);
      setCompany(settings);
    } catch (error) {
      console.error('Error loading order details:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {

    loadData();
  }, [loadData]);

  // HOOK ORDER: must sit above the `if (loading)` / `if (!order)` early
  // returns below. The null case is handled inside the callback so the hook
  // itself always runs (avoids "Rendered more hooks than the previous render").
  const edd = useMemo(
    () => (order ? calculateEDD(order, trip) : null),
    [order, trip]
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading order..." />
      </ScreenContainer>
    );
  }

  if (!order) {
    return (
      <ScreenContainer scrollable={false}>
        <EmptyState icon="orders" title="Order not found" message="This order may have been removed." />
      </ScreenContainer>
    );
  }

  // ---- handlers ----------------------------------------------------------

  const advanceStatus = async () => {
    const workflow = effectiveWorkflowStatus(order);
    const idx = ORDER_STATUS_FLOW.indexOf(workflow);
    if (idx < 0 || idx >= ORDER_STATUS_FLOW.length - 1) return;
    const next = ORDER_STATUS_FLOW[idx + 1];
    setBusy(true);
    try {
      // Side effects owned by specific steps, kept OUT of the write so that
      // `transition()` stays the single owner of every status field.
      const extraOrderPatch: Partial<Order> = {};
      const extraTripPatch: Partial<Trip> = {};

      if (next === 'Vehicle Assigned') {
        extraOrderPatch.paymentStatus = order.paymentStatus ?? 'pending';
      } else if (next === 'Loading Pending') {
        await notify(
          order.customerId, 'customer', 'Pickup Scheduled',
          `Loading for order ${order.id} is pending.`, 'info', 'order', order.id, 'track'
        );
      } else if (next === 'In Transit') {
        const startedAt = new Date().toISOString();
        if (trip) {
          // Existing trip: keep the assignment snapshots; transition() below owns
          // the derived `Trip.status` / `progressPct` (Risk 9).
          extraTripPatch.startedAt = startedAt;
          extraTripPatch.driver = order.driverName ?? trip.driver;
          extraTripPatch.vehicle = order.vehicleNumber ?? trip.vehicle;
        } else {
          // No trip yet: create one from the order assignment data.
          await dataRepository.addTrip({
            customer: order.customer,
            driver: order.driverName ?? '',
            vehicle: order.vehicleNumber ?? '',
            pickup: order.pickup,
            delivery: order.delivery,
            status: TRIP_BY_WORKFLOW['In Transit'],
            orderId: order.id,
            eta: order.eta,
            startedAt,
            transporterId: order.transporterId,
            transporterName: order.transporterName,
          });
        }
      } else if (next === 'Completed') {
        const amountNum = order.amount;
        // Guard against duplicate invoice/payment generation (e.g. re-advance).
        const existingInvoice = order.invoiceId
          ? (await dataRepository.getInvoices()).find((i) => i.id === order.invoiceId)
          : undefined;
        if (!existingInvoice) {
          const createdInvoice = await dataRepository.addInvoice(
            await buildTaxInvoiceDraft({
              orderId: order.id,
              customerId: order.customerId,
              customerName: order.customer,
              lineItems: [
                {
                  description: `Transportation ${order.pickup} → ${order.delivery}`,
                  quantity: 1,
                  rate: amountNum,
                },
              ],
              dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
              notes: '',
            })
          );
          extraOrderPatch.invoiceId = createdInvoice.id;
          setInvoice(createdInvoice);
          const existingPayment = (await dataRepository.getPayments()).find(
            (p) => p.orderId === order.id && p.payeeType === 'customer'
          );
          if (!existingPayment) {
            await dataRepository.addPayment({
              customer: order.customer,
              amount: amountNum,
              date: new Date().toISOString().slice(0, 10),
              status: 'pending',
              orderId: order.id,
              customerId: order.customerId,
              payeeType: 'customer',
              payeeId: order.customerId,
              payeeName: order.customer,
              paymentMethod: '',
              notes: '',
            });
          }
        }
      }

      // Single write (Risk 9): `transition()` derives `status` + `progressPct`
      // from the workflow, appends the history entry and mirrors `Trip.status`.
      // Previously `status` was only assigned in two of the eleven branches, so
      // advancing to e.g. 'Delivered' left the coarse axis at 'pending'.
      await transition(order, next, {
        note: 'Advanced by admin',
        extraOrderPatch,
        extraTripPatch,
      });
      await loadData();
    } catch (error) {
      console.error('advanceStatus error:', error);
      Alert.alert('Error', 'Could not advance the order status. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const uploadPOD = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please grant photo library access to upload the POD.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: false,
      quality: 0.6,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    try {
      setBusy(true);
      await dataRepository.updateOrder(order.id, { podUri: asset.uri, podAt: new Date().toISOString() });
      await pushHistory(order.id, { podUri: asset.uri, podAt: new Date().toISOString() }, 'POD Uploaded');
      await loadData();
    } catch (error) {
      console.error('POD upload error:', error);
      Alert.alert('Error', 'Could not save the POD. Please try again.');
    } finally {
      setBusy(false);
    }
  };


  const completeOrder = async () => {
    if (!order.podUri) {
      Alert.alert('POD required', 'Upload a proof of delivery before completing.');
      return;
    }
    const patch: Partial<Order> = {};
    setBusy(true);
    try {
      const amountNum = order.amount;
      const existingInvoice = order.invoiceId
        ? (await dataRepository.getInvoices()).find((i) => i.id === order.invoiceId)
        : undefined;
      if (!existingInvoice) {
        const createdInvoice = await dataRepository.addInvoice(
          await buildTaxInvoiceDraft({
            orderId: order.id,
            customerId: order.customerId,
            customerName: order.customer,
            lineItems: [
              {
                description: `Transportation ${order.pickup} → ${order.delivery}`,
                quantity: 1,
                rate: amountNum,
              },
            ],
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
            notes: '',
          })
        );
        patch.invoiceId = createdInvoice.id;
        setInvoice(createdInvoice);
        const existingPayment = (await dataRepository.getPayments()).find(
          (p) => p.orderId === order.id && p.payeeType === 'customer'
        );
        if (!existingPayment) {
          await dataRepository.addPayment({
            customer: order.customer,
            amount: amountNum,
            date: new Date().toISOString().slice(0, 10),
            status: 'pending',
            orderId: order.id,
            customerId: order.customerId,
            payeeType: 'customer',
            payeeId: order.customerId,
            payeeName: order.customer,
            paymentMethod: '',
            notes: '',
          });
        }
      }
      await transition(order, 'Completed', {
        note: 'Order completed & invoice generated',
        extraOrderPatch: patch,
      });
      await loadData();
    } catch (error) {
      console.error('completeOrder error:', error);
      Alert.alert('Error', 'Could not complete the order. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const assignTransporter = async (t: Transporter) => {
    setPickerFor(null);
    setBusy(true);
    try {
      const patch: Partial<Order> = { transporterId: t.id, transporterName: t.name };
      await pushHistory(order.id, patch, 'Transporter Assigned', t.name);
      await loadData();
    } catch (error) {
      console.error('assignTransporter error:', error);
    } finally {
      setBusy(false);
    }
  };

  const assignDriver = async (d: Driver) => {
    setPickerFor(null);
    setBusy(true);
    try {
      const patch: Partial<Order> = { assignedDriverId: d.id, driverName: d.name };
      await pushHistory(order.id, patch, 'Driver Assigned', d.name);
      await loadData();
    } catch (error) {
      console.error('assignDriver error:', error);
    } finally {
      setBusy(false);
    }
  };

  const assignVehicle = async (v: Vehicle) => {
    setPickerFor(null);
    setBusy(true);
    try {
      const patch: Partial<Order> = { assignedVehicleId: v.id, vehicleNumber: v.number };
      await pushHistory(order.id, patch, 'Vehicle Assigned', v.number);
      await loadData();
    } catch (error) {
      console.error('assignVehicle error:', error);
    } finally {
      setBusy(false);
    }
  };


  const cancelOrder = async () => {
    if (!cancelReason.trim()) {
      Alert.alert('Reason required', 'Please enter a cancellation reason.');
      return;
    }
    setBusy(true);
    try {
      // Was a double-write that also left the linked Trip running (defect I5).
      await transition(order, 'Cancelled', {
        cancelReason,
        note: cancelReason,
      });
      await notify(
        order.customerId, 'customer', 'Order Cancelled',
        `Order ${order.id} has been cancelled.`, 'warning', 'order', order.id, 'view'
      );
      setCancelModal(false);
      setCancelReason('');
      await loadData();
    } catch (error) {
      console.error('cancelOrder error:', error);
      Alert.alert('Error', 'Could not cancel the order.');
    } finally {
      setBusy(false);
    }
  };

  const recordPayment = async () => {
    if (!invoice) return;
    if (invoice.status === 'paid') {
      Alert.alert('Already paid', 'This invoice has already been settled.');
      return;
    }
    setBusy(true);
    try {
      const patchOrder: Partial<Order> = { paymentStatus: 'paid' };
      await dataRepository.updateOrder(order.id, patchOrder);
      await pushHistory(order.id, patchOrder, 'Payment Received',
        `${paymentMethod} · ${formatCurrency(Number(invoice.amount))}`);
      await dataRepository.updateInvoice(invoice.id, { status: 'paid', paidAt: new Date().toISOString() });
      await dataRepository.addPayment({
        customer: order.customer,
        amount: Number(invoice.amount),
        date: new Date().toISOString().slice(0, 10),
        status: 'paid',
        orderId: order.id,
        customerId: order.customerId,
        paymentMethod,
        payeeType: 'customer',
        payeeId: order.customerId,
        payeeName: order.customer,
        receiptNo: `RCP-${invoice.id}`,
        notes: '',
      });
      await dataRepository.addLedgerEntry({
        type: 'credit',
        description: `Payment received for order ${order.id}`,
        amount: Number(invoice.amount),
        date: new Date().toISOString().slice(0, 10),
        reference: invoice.id,
        entityId: order.id,
        entityType: 'order',
      });
      await notify(
        order.customerId, 'customer', 'Payment Received',
        `Payment of ${formatCurrency(Number(invoice.amount))} recorded for order ${order.id}.`,
        'success', 'order', order.id, 'invoice'
      );
      setPaymentModal(false);
      await loadData();
    } catch (error) {
      console.error('recordPayment error:', error);
      Alert.alert('Error', 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  };

  const raiseDispute = async () => {
    if (!disputeText.trim()) {
      Alert.alert('Details required', 'Please describe the dispute.');
      return;
    }
    setBusy(true);
    try {
      await dataRepository.addComplaint({
        category: 'dispute',
        raisedByRole: 'admin',
        raisedById: 'admin',
        raisedByName: 'Admin',
        againstType: 'order',
        againstId: order.id,
        againstName: order.customer,
        subject: `Dispute for order ${order.id}`,
        description: disputeText,
        priority: 'high',
        status: 'open',
        assignedTo: 'admin',
        assignedToName: 'Admin',
        messages: [{
          id: `MSG-${Date.now().toString(36)}`,
          author: 'Admin',
          authorRole: 'admin',
          message: disputeText,
          at: new Date().toISOString(),
        }],
        statusHistory: [{ status: 'open', at: new Date().toISOString() }],
        createdAt: new Date().toISOString(),
      });
      const disputeId = `CPL-${Date.now().toString(36).toUpperCase()}`;
      // Was `status: 'cancelled'` written ALONE, leaving `workflowStatus` on
      // whatever it was (e.g. 'In Transit') — so the customer tracking screen
      // showed a "cancelled" order still in transit, and admin counters counted
      // it as both cancelled and active (defect I1/D1). Now one derived write,
      // which also stops the linked trip.
      await transition(order, 'Cancelled', {
        note: disputeText.slice(0, 80),
        extraOrderPatch: { disputeId },
      });
      setDisputeModal(false);
      setDisputeText('');
      await loadData();
    } catch (error) {
      console.error('raiseDispute error:', error);
      Alert.alert('Error', 'Could not raise the dispute.');
    } finally {
      setBusy(false);
    }
  };

  // ---- derived values for render ----------------------------------------

  // `workflowStatus` is the source of truth (Risk 9); fall back to the legacy
  // coarse value so records written before the migration still resolve.
  const workflow = effectiveWorkflowStatus(order);
  // Terminal is derived from the workflow, not the coarse axis, so an order can
  // never be simultaneously "cancelled" and advancing.
  const isTerminal = workflow === 'Completed' || workflow === 'Cancelled';
  const idx = workflowIndex(workflow);
  const nextStatus: OrderWorkflowStatus | null =
    idx >= 0 && idx < ORDER_STATUS_FLOW.length - 1 ? ORDER_STATUS_FLOW[idx + 1] : null;
  const activeDriver = drivers.find((d) => d.id === order.assignedDriverId) ?? null;
  const activeVehicle = vehicles.find((v) => v.id === order.assignedVehicleId) ?? null;
  const activeTransporter = transporters.find((t) => t.id === order.transporterId) ?? null;
  const canPay = !!invoice && invoice.status !== 'paid' && order.status === 'completed';
  /** VAT rate used for legacy invoices that carry no snapshot of their own. */
  const defaultVatPercent = Number(company?.taxPercent ?? LOCALE.vatPercent);
  const invoiceVat = invoice ? invoiceVatBreakdown(invoice, defaultVatPercent) : null;

  // ---- render -----------------------------------------------------------

  return (
    <ScreenContainer scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Status header */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.orderId, { color: colors.text }]}>{order.id}</Text>
              <Text style={[styles.orderRoute, { color: colors.textSecondary }]}>
                {order.pickup} → {order.delivery}
              </Text>
            </View>
            <StatusBadge status={order.status} />
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Customer</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>{order.customer}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Cargo</Text>
            <Text style={[styles.metaValue, { color: colors.text }]} numberOfLines={1}>{order.cargo} · {order.quantity}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Amount</Text>
            <Text style={[styles.metaAmount, { color: colors.primary }]}>{formatCurrency(order.amount)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Payment</Text>
            <StatusBadge status={order.paymentStatus === 'paid' ? 'paid' : 'pending'} />
          </View>

          {/* Workflow progress */}
          <Text style={[styles.workflowLabel, { color: colors.textMuted }]}>Workflow: {workflow}</Text>
          {edd?.target && (
            <View style={styles.eddRow}>
              <Text style={[styles.workflowLabel, { color: colors.textMuted }]}>
                EDD {edd.display}
              </Text>
              {edd.status !== 'Scheduled' && <EDDBadge status={edd.status} />}
            </View>
          )}
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { backgroundColor: colors.primary, width: widthPercent(workflow) }]} />
          </View>
        </View>



        {/* Lifecycle actions */}
        {!isTerminal && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Lifecycle Actions</Text>
            {nextStatus && (
              <PrimaryButton
                title={busy ? 'Working…' : 'Advance to: ' + nextStatus}
                icon="forward"
                loading={busy}
                onPress={advanceStatus}
                style={styles.actionButton}
              />
            )}
            {workflow === 'Delivered' && !order.podUri && (
              <PrimaryButton title="Upload POD" icon="camera" onPress={uploadPOD} disabled={busy} style={styles.actionButton} />
            )}
            {workflow === 'Delivered' && order.status !== 'completed' && (
              <PrimaryButton title="Complete & Generate Invoice" icon="check-circle" onPress={completeOrder} disabled={busy} style={styles.actionButton} />
            )}
            {canPay && (
              <PrimaryButton title="Record Payment" icon="earnings" onPress={() => setPaymentModal(true)} disabled={busy} style={styles.actionButton} />
            )}
            {order.podUri ? (
              <View style={styles.podRow}>
                <Image source={{ uri: order.podUri }} style={styles.podImage} resizeMode="cover" />
                <Text style={[styles.podText, { color: colors.textSecondary }]}>POD attached{order.podAt ? ' · ' + new Date(order.podAt).toLocaleDateString() : ''}</Text>
              </View>
            ) : null}
            <View style={styles.dangerRow}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { borderColor: colors.warning }]}
                onPress={() => setDisputeModal(true)}
                disabled={busy}
              >
                <Icon name="warning" size={16} color={colors.warning} />
                <Text style={[styles.secondaryBtnText, { color: colors.warning }]}>Raise Dispute</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { borderColor: colors.error }]}
                onPress={() => setCancelModal(true)}
                disabled={busy}
              >
                <Icon name="close-circle" size={16} color={colors.error} />
                <Text style={[styles.secondaryBtnText, { color: colors.error }]}>Cancel Order</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}


        {/* Assignments */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Assignments</Text>
          {[
            {
              label: 'Transporter',
              value: activeTransporter ? activeTransporter.name : (order.transporterName ?? 'Not assigned'),
              id: activeTransporter ? activeTransporter.id : order.transporterId,
              action: () => setPickerFor('transporter'),
            },
            {
              label: 'Driver',
              value: activeDriver ? activeDriver.name : (order.driverName ?? 'Not assigned'),
              id: activeDriver ? activeDriver.id : order.assignedDriverId,
              action: () => setPickerFor('driver'),
            },
            {
              label: 'Vehicle',
              value: activeVehicle ? activeVehicle.number : (order.vehicleNumber ?? 'Not assigned'),
              id: activeVehicle ? activeVehicle.id : order.assignedVehicleId,
              action: () => setPickerFor('vehicle'),
            },
          ].map((row) => (
            <View key={row.label} style={styles.assignRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.assignLabel, { color: colors.textMuted }]}>{row.label}</Text>
                <Text style={[styles.assignValue, { color: colors.text }]}>{row.value}</Text>
              </View>
              {!isTerminal && (
                <TouchableOpacity style={[styles.assignBtn, { backgroundColor: colors.primary + '15' }]} onPress={row.action}>
                  <Icon name={row.id ? 'edit' : 'add'} size={14} color={colors.primary} />
                  <Text style={[styles.assignBtnText, { color: colors.primary }]}>{row.id ? 'Change' : 'Assign'}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          {activeDriver && activeDriver.phone ? (
            <Text style={[styles.assignPhone, { color: colors.textMuted }]}>Driver contact: {activeDriver.phone}</Text>
          ) : null}
        </View>

        {/* Trip */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Trip</Text>
          {trip ? (
            <>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Trip ID</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>{trip.id}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Status</Text>
                <StatusBadge status={trip.status} />
              </View>
              {typeof trip.progressPct === 'number' && (
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.accent, width: `${trip.progressPct}%` as DimensionValue }]} />
                </View>
              )}
            </>
          ) : (
            <Text style={[styles.emptyLine, { color: colors.textMuted }]}>No trip yet — created automatically when the order moves In Transit.</Text>
          )}
        </View>


        {/* Invoice & payment */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Invoice & Payment</Text>
          {invoice ? (
            <>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Invoice</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>{invoice.id} · {invoiceVat ? invoiceDocumentTitle(invoiceVat) : ""}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Subtotal (net)</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>
                  {invoiceVat ? formatCurrency(invoiceVat.subtotal, { withDecimals: true }) : ""}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
                  {invoiceVat ? vatRateLabel(invoiceVat.vatPercent) : ""}
                </Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>
                  {invoiceVat ? formatCurrency(invoiceVat.vatAmount, { withDecimals: true }) : ""}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Seller TRN</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>
                  {invoiceVat?.sellerTrn ?? "Not configured"}
                </Text>
              </View>
              {invoiceVat?.buyerTrn ? (
                <View style={styles.metaRow}>
                  <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Buyer TRN</Text>
                  <Text style={[styles.metaValue, { color: colors.text }]}>{invoiceVat.buyerTrn}</Text>
                </View>
              ) : null}
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Total (incl. VAT)</Text>
                <Text style={[styles.metaAmount, { color: colors.primary }]}>
                  {formatCurrency(Number(invoice.amount), { withDecimals: true })}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Due</Text>
                <Text style={[styles.metaValue, { color: colors.text }]}>{invoice.dueDate}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Status</Text>
                <StatusBadge status={invoice.status} />
              </View>
              {invoice.status !== 'paid' && order.status === 'completed' && (
                <PrimaryButton title="Record Payment" icon="earnings" onPress={() => setPaymentModal(true)} style={styles.actionButton} />
              )}
            </>
          ) : (
            <Text style={[styles.emptyLine, { color: colors.textMuted }]}>Invoice is generated automatically when the order completes.</Text>
          )}
        </View>

        {/* Documents */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Documents</Text>
          {documents.length === 0 ? (
            <Text style={[styles.emptyLine, { color: colors.textMuted }]}>No documents attached. POD uploads appear here.</Text>
          ) : (
            documents.map((d) => (
              <View key={d.id} style={styles.docRow}>
                <Icon name="note" size={16} color={colors.primary} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[styles.docName, { color: colors.text }]} numberOfLines={1}>{d.type} · {d.fileName}</Text>
                  <Text style={[styles.docDate, { color: colors.textMuted }]}>{new Date(d.uploadedAt).toLocaleDateString()}</Text>
                </View>
                <StatusBadge status={d.verificationStatus ?? 'pending'} />
              </View>
            ))
          )}
        </View>

        {/* Timeline */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, marginBottom: 24 }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Status History</Text>
          {(order.statusHistory ?? []).length === 0 ? (
            <Text style={[styles.emptyLine, { color: colors.textMuted }]}>No history recorded yet.</Text>
          ) : (
            (order.statusHistory ?? []).map((e, i) => (
              <View key={e.at + '-' + i} style={styles.timelineRow}>
                <View style={[styles.timelineDot, { backgroundColor: i === (order.statusHistory ?? []).length - 1 ? colors.primary : colors.border }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.timelineStatus, { color: colors.text }]}>{e.status}{e.note ? ' — ' + e.note : ''}</Text>
                  <Text style={[styles.timelineDate, { color: colors.textMuted }]}>{new Date(e.at).toLocaleString()}</Text>
                </View>
              </View>
            ))
          )}
        </View>


        {/* Entity / action modals */}
        <EntityPickerModal
          visible={pickerFor !== null}
          kind={pickerFor}
          transporters={transporters}
          drivers={drivers}
          vehicles={vehicles}
          onSelectTransporter={assignTransporter}
          onSelectDriver={assignDriver}
          onSelectVehicle={assignVehicle}
          onClose={() => setPickerFor(null)}
        />

        <Modal visible={cancelModal} transparent animationType="slide" onRequestClose={() => setCancelModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Cancel Order</Text>
              <FormInput label="Cancellation Reason *" value={cancelReason} onChangeText={setCancelReason} placeholder="e.g. Customer requested cancellation" multiline />
              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background, flex: 1 }]} onPress={() => setCancelModal(false)}>
                  <Text style={[styles.modalCloseText, { color: colors.text }]}>Keep Order</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.error, flex: 1 }]} onPress={cancelOrder} disabled={busy}>
                  <Text style={styles.modalCloseTextWhite}>{busy ? 'Cancelling…' : 'Cancel Order'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={paymentModal} transparent animationType="slide" onRequestClose={() => setPaymentModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Record Payment</Text>
              {invoice && (
                <Text style={[styles.emptyLine, { color: colors.textSecondary }]}>
                  {formatCurrency(Number(invoice.amount))} for invoice {invoice.id}
                </Text>
              )}
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Payment Method</Text>
              <View style={styles.methodRow}>
                {['Bank Transfer', 'Cash', 'Cheque', 'Online'].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.methodChip, { borderColor: paymentMethod === m ? colors.primary : colors.border }, paymentMethod === m && { backgroundColor: colors.primary + '15' }]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text style={[styles.methodText, { color: paymentMethod === m ? colors.primary : colors.text }]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background, flex: 1 }]} onPress={() => setPaymentModal(false)}>
                  <Text style={[styles.modalCloseText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.success, flex: 1 }]} onPress={recordPayment} disabled={busy}>
                  <Text style={styles.modalCloseTextWhite}>{busy ? 'Saving…' : 'Confirm Payment'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={disputeModal} transparent animationType="slide" onRequestClose={() => setDisputeModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Raise Dispute</Text>
              <FormInput label="Dispute Details *" value={disputeText} onChangeText={setDisputeText} placeholder="Describe the issue to open a support case" multiline />
              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background, flex: 1 }]} onPress={() => setDisputeModal(false)}>
                  <Text style={[styles.modalCloseText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.warning, flex: 1 }]} onPress={raiseDispute} disabled={busy}>
                  <Text style={styles.modalCloseTextWhite}>{busy ? 'Opening…' : 'Open Dispute'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </ScreenContainer>
  );
};


const widthPercent = (status: string): DimensionValue => (workflowProgressPct(status) + '%') as DimensionValue;

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginVertical: 8, padding: 16, borderRadius: 14, borderWidth: 1 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  orderId: { fontSize: 20, fontWeight: '800' },
  orderRoute: { fontSize: 14, marginTop: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  metaLabel: { fontSize: 13 },
  metaValue: { fontSize: 14, fontWeight: '600', flex: 1, textAlign: 'right', marginLeft: 12 },
  metaAmount: { fontSize: 16, fontWeight: '800' },
  workflowLabel: { fontSize: 12, marginTop: 10, marginBottom: 6 },
  eddRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  actionButton: { marginBottom: 10 },
  podRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
  podImage: { width: 64, height: 48, borderRadius: 8, marginRight: 10, backgroundColor: '#E0DCD5' },
  podText: { fontSize: 12, flex: 1 },
  dangerRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secondaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 8, borderWidth: 1 },
  secondaryBtnText: { fontSize: 13, fontWeight: '600' },
  assignRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  assignLabel: { fontSize: 12 },
  assignValue: { fontSize: 15, fontWeight: '600', marginTop: 2 },
  assignBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  assignBtnText: { fontSize: 12, fontWeight: '700' },
  assignPhone: { fontSize: 12, marginTop: 4 },
  emptyLine: { fontSize: 13, lineHeight: 18 },
  docRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  docName: { fontSize: 13, fontWeight: '600' },
  docDate: { fontSize: 11, marginTop: 2 },
  timelineRow: { flexDirection: 'row', paddingVertical: 8, alignItems: 'flex-start' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5, marginRight: 12 },
  timelineStatus: { fontSize: 13, fontWeight: '600' },
  timelineDate: { fontSize: 11, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 14 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 8 },
  pickerName: { fontSize: 14, fontWeight: '600' },
  pickerSub: { fontSize: 12, marginTop: 2 },
  pickerLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  methodChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  methodText: { fontSize: 13, fontWeight: '600' },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCloseBtn: { padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  modalCloseText: { fontSize: 14, fontWeight: '600' },
  modalCloseTextWhite: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

export default OrderDetails;
