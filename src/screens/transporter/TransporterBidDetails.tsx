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
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import type { CompositeScreenProps } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList, TransporterTabParamList } from '../../types/navigation';
import { Bid, Load } from '../../types/data';
import {
  bidLoadOf,
  deriveBidStatus,
  loadTransporterSnapshot,
  reviseBid,
  withdrawBid,
  TransporterSnapshot,
} from '../../services/transporterService';
import { timeAgo } from '../../components/ui/ActivityFeed';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import ConfirmModal from '../../components/ui/ConfirmModal';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

/**
 * Stack screen that can also jump back to a bottom tab (Orders), so it is
 * typed as a composite of the root stack and the tab navigator.
 */
type BidDetailsProps = CompositeScreenProps<
  NativeStackScreenProps<TransporterStackParamList, 'TransporterBidDetails'>,
  BottomTabScreenProps<TransporterTabParamList>
>;

const STATUS_EXPLANATION: Record<Bid['status'], string> = {
  pending: 'The shipper is reviewing your quotation. You will be alerted when it is accepted or rejected.',
  accepted: 'Congratulations — your quotation was accepted and an order has been created. Check Orders for details.',
  rejected: 'The shipper awarded this load to another transporter. Browse the loads board for similar freight.',
  withdrawn: 'You withdrew this quotation. You can submit a new one from the loads board while it is still available.',
  expired: 'The pickup date passed before the shipper responded. Submit a fresh quotation if similar loads appear.',
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
};

const TransporterBidDetails: React.FC<BidDetailsProps> = ({ route, navigation }) => {
  const { bidId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [reviseVisible, setReviseVisible] = useState(false);
  const [amount, setAmount] = useState('');
  const [etaDays, setEtaDays] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setSnapshot(await loadTransporterSnapshot(user));
    } catch (error) {
      console.error('Error loading bid details:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const bid: Bid | null = useMemo(
    () => snapshot?.bids.find(b => b.id === bidId) ?? null,
    [snapshot, bidId]
  );
  const loadRecord: Load | null = useMemo(
    () => (snapshot ? bidLoadOf(snapshot.loads, bid?.loadId ?? '') : null),
    [snapshot, bid]
  );
  const status = bid ? deriveBidStatus(bid, loadRecord) : null;

  const openRevise = () => {
    setAmount(bid ? String(bid.amount) : '');
    setEtaDays(bid?.etaDays ? String(bid.etaDays) : '');
    setMessage(bid?.message ?? '');
    setFormError('');
    setReviseVisible(true);
  };

  const submitRevise = async () => {
    if (!user || !bid || !loadRecord) return;
    const value = Number(amount);
    if (!amount || isNaN(value) || value <= 0) {
      setFormError('Enter a valid quotation.');
      return;
    }
    setSaving(true);
    try {
      await reviseBid(user, bid, loadRecord, {
        amount: value,
        trucks: bid.trucks ?? 1,
        etaDays: etaDays ? Number(etaDays) : undefined,
        message,
      });
      setReviseVisible(false);
      await load();
    } catch (error) {
      console.error('Failed to revise bid:', error);
      setFormError('Could not revise the bid. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleWithdraw = async () => {
    if (!bid) return;
    try {
      await withdrawBid(bid.id);
      setWithdrawVisible(false);
      await load();
    } catch (error) {
      console.error('Failed to withdraw bid:', error);
      setWithdrawVisible(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Bid Details" />
        <LoadingState message="Loading quotation…" />
      </View>
    );
  }

  if (!bid) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader
          title="Bid Details"
          rightAction={
            <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
              <Text style={[styles.doneText, { color: colors.primary }]}>Close</Text>
            </TouchableOpacity>
          }
        />
        <EmptyState
          icon="note"
          title="Bid not found"
          message="This quotation may have been replaced by a revision."
        />
      </View>
    );
  }

  const revised = !!bid.revisesBidId;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Bid Details"
        subtitle={`${bid.id} · submitted ${timeAgo(new Date(bid.createdAt))}`}
        rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[styles.doneText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.heroTop}>
            <Text style={[styles.amount, { color: colors.secondary }]}>
              {formatMoney(bid.amount)}
            </Text>
            {status && <StatusBadge status={status} />}
          </View>
          <TouchableOpacity
            style={styles.routeRow}
            onPress={() =>
              loadRecord &&
              navigation.navigate('TransporterLoadDetails', { loadId: loadRecord.id })
            }
            activeOpacity={0.8}
          >
            <View style={styles.routeMain}>
              <Text style={[styles.routeText, { color: colors.text }]} numberOfLines={1}>
                {loadRecord ? `${loadRecord.from} → ${loadRecord.to}` : `Load ${bid.loadId}`}
              </Text>
              <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
                {loadRecord
                  ? `${bid.loadId} · ${loadRecord.truckType} · listed ${loadRecord.price}`
                  : bid.loadId}
              </Text>
            </View>
            {loadRecord && <Icon name="chevron-right" size={16} color={colors.textMuted} />}
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Quotation</Text>
          <InfoRow label="Amount" value={formatMoney(bid.amount)} />
          <InfoRow label="Trucks Committed" value={String(bid.trucks ?? 1)} />
          <InfoRow
            label="Delivery Time"
            value={bid.etaDays ? `${bid.etaDays} day(s)` : 'Flexible'}
          />
          <InfoRow label="Truck Type" value={bid.truckType ?? loadRecord?.truckType ?? '—'} />
          {!!bid.message && <InfoRow label="Note to Shipper" value={bid.message} />}
          {revised && (
            <Text style={[styles.revisedNote, { color: colors.info }]}>
              Revision of {bid.revisesBidId}
            </Text>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Status</Text>
          <Text style={[styles.statusExplain, { color: colors.textSecondary }]}>
            {status ? STATUS_EXPLANATION[status] : ''}
          </Text>
        </View>

        {status === 'pending' && (
          <View style={styles.actionCol}>
            <PrimaryButton title="Revise Bid" onPress={openRevise} />
            <TouchableOpacity
              style={[styles.withdrawBtn, { borderColor: colors.error }]}
              onPress={() => setWithdrawVisible(true)}
            >
              <Icon name="close" size={14} color={colors.error} />
              <Text style={[styles.withdrawText, { color: colors.error }]}>Withdraw Bid</Text>
            </TouchableOpacity>
          </View>
        )}
        {status === 'accepted' && (
          <PrimaryButton
            title="Open Related Orders"
            onPress={() => navigation.navigate('TOrders')}
            style={styles.actionBtn}
          />
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
      {/* Revise modal */}
      <Modal
        visible={reviseVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReviseVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Revise Quotation</Text>
            <Text style={[styles.modalRoute, { color: colors.textSecondary }]}>
              Your previous bid will be withdrawn and replaced.
            </Text>
            <FormInput
              label="New Quotation *"
              value={amount}
              onChangeText={setAmount}
              keyboardType="number-pad"
              error={formError || undefined}
            />
            <FormInput
              label="Delivery Days"
              value={etaDays}
              onChangeText={setEtaDays}
              keyboardType="number-pad"
              placeholder="e.g. 4"
            />
            <FormInput
              label="Message to Shipper"
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={2}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setReviseVisible(false)}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Submitting…' : 'Confirm Revision'}
                onPress={submitRevise}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={withdrawVisible}
        title="Withdraw this bid?"
        message={`Your ${formatMoney(bid.amount)} quotation on ${bid.loadId} will be withdrawn.`}
        confirmText="Withdraw"
        onCancel={() => setWithdrawVisible(false)}
        onConfirm={handleWithdraw}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  hero: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    marginHorizontal: 16,
    marginTop: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  amount: { fontSize: 22, fontWeight: '800' },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.15)',
  },
  routeMain: { flex: 1 },
  routeText: { fontSize: 14.5, fontWeight: '800' },
  routeMeta: { fontSize: 11.5, marginTop: 2 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  infoLabel: { fontSize: 13, flexShrink: 0 },
  infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  revisedNote: { fontSize: 12, fontWeight: '700', paddingVertical: 6 },
  statusExplain: { fontSize: 13, lineHeight: 18, paddingVertical: 8 },
  actionCol: { marginHorizontal: 16, marginTop: 14, gap: 10 },
  actionBtn: { marginHorizontal: 16, marginTop: 14 },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 9,
    paddingVertical: 11,
  },
  withdrawText: { fontSize: 13.5, fontWeight: '700' },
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
  modalTitle: { fontSize: 20, fontWeight: '800' },
  modalRoute: { fontSize: 12.5, marginTop: 4, marginBottom: 12 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  cancelText: { fontSize: 15, fontWeight: '600' },
  saveBtn: { flex: 1 },
});

export default TransporterBidDetails;
