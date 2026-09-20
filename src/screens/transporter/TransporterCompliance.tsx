import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Document } from '../../types/data';
import {
  buildCompliance,
  complianceSummary,
  ComplianceItem,
  ComplianceState,
  EXPIRY_WARNING_DAYS,
  loadTransporterSnapshot,
  renewTradeLicense,
  TransporterSnapshot,
} from '../../services/transporterService';
import { dataRepository } from '../../services/dataRepository';
import Icon from '../../components/Icon';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type ComplianceProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterCompliance'
>;

const STATE_META: Record<
  ComplianceState,
  { label: string; icon: 'check-circle' | 'time' | 'warning' | 'info'; key: 'success' | 'warning' | 'error' | 'info' }
> = {
  valid: { label: 'Valid', icon: 'check-circle', key: 'success' },
  expiring: { label: 'Expiring Soon', icon: 'time', key: 'warning' },
  expired: { label: 'Expired', icon: 'warning', key: 'error' },
  pending: { label: 'Pending Upload', icon: 'info', key: 'info' },
};

function daysLabel(item: ComplianceItem): string {
  if (item.state === 'pending') return 'No record on file';
  if (item.daysLeft === null) return 'No expiry on record';
  if (item.daysLeft < 0) return `Expired ${Math.abs(item.daysLeft)} day${Math.abs(item.daysLeft) === 1 ? '' : 's'} ago`;
  if (item.daysLeft === 0) return 'Expires today';
  return `${item.daysLeft} day${item.daysLeft === 1 ? '' : 's'} remaining`;
}

/**
 * Documents / compliance centre. Every row is derived from the shared
 * repository (trade license on the transporter profile, vehicle papers from
 * the documents store, driver papers from the driver-document store).
 * Renewing the trade license persists a new expiry on the profile row.
 */
const TransporterCompliance: React.FC<ComplianceProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [renewVisible, setRenewVisible] = useState(false);
  const [renewDate, setRenewDate] = useState('');
  const [renewError, setRenewError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [snap, docs] = await Promise.all([
        loadTransporterSnapshot(user),
        dataRepository.getDocuments(),
      ]);
      setSnapshot(snap);
      setDocuments(docs);
    } catch (e) {
      console.error('Error loading compliance:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const items = useMemo(
    () => (snapshot ? buildCompliance(snapshot, documents) : []),
    [snapshot, documents]
  );
  const summary = useMemo(() => complianceSummary(items), [items]);

  const openRenew = () => {
    const current = snapshot?.profile?.documentsExpiry ?? '';
    setRenewDate(current);
    setRenewError('');
    setRenewVisible(true);
  };

  const submitRenew = async () => {
    const profile = snapshot?.profile;
    if (!profile) return;
    const trimmed = renewDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setRenewError('Enter the expiry date as YYYY-MM-DD (e.g. 2027-08-15).');
      return;
    }
    const ts = new Date(`${trimmed}T23:59:59`).getTime();
    if (isNaN(ts)) {
      setRenewError('That date could not be parsed. Use YYYY-MM-DD.');
      return;
    }
    if (ts < Date.now()) {
      setRenewError('The new expiry date must be in the future.');
      return;
    }
    setSaving(true);
    try {
      await renewTradeLicense(profile, trimmed);
      setRenewVisible(false);
      await load();
    } catch (e) {
      console.error('Failed to renew trade license:', e);
      setRenewError('Could not save the new expiry. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const backAction = (
    <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
      <Text style={[styles.backText, { color: colors.primary }]}>Done</Text>
    </TouchableOpacity>
  );

  if (loading || !snapshot) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader
          title="Documents & Compliance"
          rightAction={backAction}
        />
        <LoadingState message="Checking compliance…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Documents & Compliance"
        subtitle={
          summary.expired + summary.expiring > 0
            ? `${summary.expired} expired · ${summary.expiring} expiring soon`
            : `${summary.total} records tracked`
        }
        rightAction={backAction}
      />

      {items.length === 0 ? (
        <EmptyState
          icon="documents"
          title="Nothing to track yet"
          message="Add vehicles and drivers to your fleet and their documents will be tracked here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.summaryRow}>
            {[
              {
                label: 'Valid',
                value: summary.total - summary.expired - summary.expiring - summary.pending,
                key: 'success' as const,
              },
              { label: 'Expiring', value: summary.expiring, key: 'warning' as const },
              { label: 'Expired', value: summary.expired, key: 'error' as const },
              { label: 'Pending', value: summary.pending, key: 'info' as const },
            ].map(chip => (
              <View
                key={chip.label}
                style={[
                  styles.summaryChip,
                  { backgroundColor: `${colors[chip.key]}1A` },
                ]}
              >
                <Text style={[styles.summaryValue, { color: colors[chip.key] }]}>
                  {chip.value}
                </Text>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                  {chip.label}
                </Text>
              </View>
            ))}
          </View>

          {items.map(item => {
            const meta = STATE_META[item.state];
            const toneColor = colors[meta.key];
            return (
              <View
                key={item.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[styles.iconWrap, { backgroundColor: `${toneColor}1A` }]}
                  >
                    <Icon name={meta.icon} size={17} color={toneColor} />
                  </View>
                  <View style={styles.cardMain}>
                    <Text
                      style={[styles.cardTitle, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={[styles.cardMeta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {item.scope === 'company'
                        ? `Company · ${item.reference ?? 'No reference'}`
                        : item.owner}
                    </Text>
                  </View>
                  <View
                    style={[styles.stateChip, { backgroundColor: `${toneColor}1A` }]}
                  >
                    <Text style={[styles.stateText, { color: toneColor }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <Icon name="calendar" size={13} color={colors.textMuted} />
                  <Text style={[styles.expiryText, { color: colors.textSecondary }]}>
                    {item.expiry ? `Expires ${item.expiry} · ` : ''}
                    {daysLabel(item)}
                  </Text>
                </View>

                {item.files.length > 0 && (
                  <View style={styles.filesWrap}>
                    {item.files.map(f => (
                      <View key={f.id} style={styles.fileRow}>
                        <Icon name="note" size={13} color={colors.textMuted} />
                        <Text
                          style={[styles.fileName, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {f.fileName}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {item.scope === 'company' && (
                  <TouchableOpacity
                    style={[styles.renewBtn, { borderColor: colors.accent }]}
                    onPress={openRenew}
                  >
                    <Icon name="edit" size={14} color={colors.accent} />
                    <Text style={[styles.renewText, { color: colors.accent }]}>
                      {item.state === 'valid' ? 'Update Expiry' : 'Renew License'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}

          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Driver and vehicle papers are uploaded from the driver document centre.
            Trade license renewals update your company profile instantly.
          </Text>
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      <Modal
        visible={renewVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenewVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Renew Trade License
            </Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
              {snapshot.profile?.name ?? 'Your company'} ·{' '}
              {snapshot.profile?.documents ?? 'No license number on file'}
            </Text>

            <Text style={[styles.inputLabel, { color: colors.text }]}>
              New expiry date (YYYY-MM-DD)
            </Text>
            <View style={styles.dateRow}>
              <TextInput
                style={[
                  styles.dateInput,
                  {
                    borderColor: renewError ? colors.error : colors.border,
                    color: colors.text,
                  },
                ]}
                value={renewDate}
                onChangeText={v => {
                  setRenewDate(v);
                  setRenewError('');
                }}
                placeholder="e.g. 2027-08-15"
                placeholderTextColor={colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[styles.quickFillBtn, { backgroundColor: `${colors.accent}1A` }]}
                onPress={() => {
                  // Convenience: fast-fill one year from today.
                  const d = new Date();
                  d.setFullYear(d.getFullYear() + 1);
                  const pad = (n: number) => String(n).padStart(2, '0');
                  setRenewDate(
                    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
                  );
                  setRenewError('');
                }}
              >
                <Text style={[styles.quickFillText, { color: colors.accent }]}>
                  +1 year
                </Text>
              </TouchableOpacity>
            </View>
            {!!renewError && (
              <Text style={[styles.errorText, { color: colors.error }]}>
                {renewError}
              </Text>
            )}
            <Text style={[styles.policyNote, { color: colors.textMuted }]}>
              Documents within {EXPIRY_WARNING_DAYS} days of expiry are flagged as
              “Expiring Soon” on your Home screen.
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setRenewVisible(false)}
              >
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                title={saving ? 'Saving…' : 'Save Expiry'}
                onPress={submitRenew}
                disabled={saving}
                style={styles.saveBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default TransporterCompliance;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backText: { fontSize: 14, fontWeight: '700' },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
  },
  summaryChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  summaryValue: { fontSize: 17, fontWeight: '800' },
  summaryLabel: { fontSize: 10.5, marginTop: 2 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    marginHorizontal: 16,
    marginTop: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800' },
  cardMeta: { fontSize: 12, marginTop: 2 },
  stateChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stateText: { fontSize: 10.5, fontWeight: '800' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  expiryText: { fontSize: 12, flex: 1 },
  filesWrap: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.15)',
    paddingTop: 8,
    gap: 5,
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fileName: { fontSize: 11.5, flex: 1 },
  renewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 9,
    paddingVertical: 9,
    marginTop: 12,
  },
  renewText: { fontSize: 13, fontWeight: '700' },
  hint: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 14,
    marginHorizontal: 24,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 420,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalSub: { fontSize: 12.5, marginTop: 3 },
  inputLabel: { fontSize: 13.5, fontWeight: '600', marginTop: 14, marginBottom: 6 },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  quickFillBtn: {
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickFillText: { fontSize: 12.5, fontWeight: '800' },
  errorText: { fontSize: 12.5, marginTop: 8 },
  policyNote: { fontSize: 11, marginTop: 10, lineHeight: 15 },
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
