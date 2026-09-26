import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../../contexts/ThemeContext';
import { AdminOperationsParamList } from '../../types/navigation';
import { Quotation, RFQLineItem } from '../../types/data';
import {
  canConvertToOrder,
  canReviseQuote,
  canSendQuote,
  convertToOrder,
  defaultValidUntil,
  deriveExpiredStatus,
  loadAllQuotations,
  normalizeLineItems,
  quotationServiceLabel,
  quotationStatusLabel,
  quotationVatPercent,
  quoteTotals,
  reviseQuote,
  saveInternalNotes,
  sendQuote,
  startReview,
} from '../../services/quotationService';
import { LOCALE } from '../../constants/locale';
import { formatCurrency } from '../../utils/currency';
import ScreenContainer from '../../components/ui/ScreenContainer';
import ScreenHeader from '../../components/ui/ScreenHeader';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import SecondaryButton from '../../components/ui/SecondaryButton';
import FormInput from '../../components/forms/FormInput';
import StatusBadge from '../../components/ui/StatusBadge';
import Icon from '../../components/Icon';

type Props = NativeStackScreenProps<AdminOperationsParamList, 'AdminRFQDetails'>;

interface DraftLine {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  rate: string;
}

let draftCounter = 0;

function newDraft(): DraftLine {
  draftCounter += 1;
  return { id: `draft-${Date.now()}-${draftCounter}`, description: '', quantity: '1', unit: 'day', rate: '' };
}

function toDraft(line: RFQLineItem): DraftLine {
  return {
    id: line.id,
    description: line.description,
    quantity: String(line.quantity),
    unit: line.unit,
    rate: String(line.rate),
  };
}



function formatDay(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(LOCALE.localeTag, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const SummaryRow: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.summaryRow}>
      <Text style={[strong ? styles.summaryLabelStrong : styles.summaryLabel, { color: strong ? colors.text : colors.textSecondary }]}>
        {label}
      </Text>
      <Text style={[strong ? styles.summaryValueStrong : styles.summaryValue, { color: strong ? colors.primary : colors.text }]}>
        {value}
      </Text>
    </View>
  );
};

const AdminRFQDetails: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [drafts, setDrafts] = useState<DraftLine[]>([]);
  const [validUntil, setValidUntil] = useState('');
  const [notes, setNotes] = useState('');
  const [vatPercent, setVatPercent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [all, rate] = await Promise.all([loadAllQuotations(), quotationVatPercent()]);
      const found = all.find(item => item.id === route.params.quotationId) ?? null;
      setQuotation(found);
      setVatPercent(rate);
      if (found) {
        setDrafts(found.lineItems?.length ? found.lineItems.map(toDraft) : [newDraft()]);
        setValidUntil(found.validUntil ?? defaultValidUntil());
        setNotes(found.internalNotes ?? '');
      } else {
        setDrafts([newDraft()]);
        setValidUntil(defaultValidUntil());
        setNotes('');
      }
    } catch (error) {
      console.error('Error loading quotation:', error);
    } finally {
      setLoading(false);
    }
  }, [route.params.quotationId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const updateDraft = (id: string, patch: Partial<DraftLine>) => {
    setDrafts(current => current.map(item => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeDraft = (id: string) => {
    setDrafts(current => (current.length === 1 ? [newDraft()] : current.filter(item => item.id !== id)));
  };

  const normalized = normalizeLineItems(
    drafts.map(draft => ({
      id: draft.id.startsWith('draft-') ? undefined : draft.id,
      description: draft.description,
      quantity: Number(draft.quantity),
      unit: draft.unit,
      rate: Number(draft.rate),
    }))
  );
  const totals = quoteTotals(normalized, vatPercent);
  const canSend = quotation ? canSendQuote(quotation) : false;
  const canRevise = quotation ? canReviseQuote(quotation) : false;
  const canConvert = quotation ? canConvertToOrder(quotation) : false;

  const run = async (label: string, action: () => Promise<Quotation | string>) => {
    setBusy(true);
    try {
      const result = await action();
      await load();
      Alert.alert(label, typeof result === 'string' ? result : 'The quotation has been updated.');
    } catch (error) {
      console.error(`Error on ${label}:`, error);
      Alert.alert('Action failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSend = () =>
    run('Quote sent', async () => {
      const updated = await sendQuote(quotation!.id, normalized, validUntil, notes);
      return `${updated.id} priced and sent to ${updated.companyName ?? updated.customerName}.`;
    });

  const handleRevise = () =>
    run('Revision issued', async () => {
      const revision = await reviseQuote(quotation!.id, normalized, validUntil, notes);
      return `${revision.id} issued. ${quotation!.id} is now superseded.`;
    });

  const handleConvert = () =>
    run('Converted to order', async () => {
      const result = await convertToOrder(quotation!.id);
      return `${quotation!.id} is now order ${result.order.id}.`;
    });

  const handleNotes = () =>
    run('Notes saved', async () => {
      await saveInternalNotes(quotation!.id, notes);
      return 'Internal notes saved.';
    });

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading quotation" />
      </ScreenContainer>
    );
  }

  if (!quotation) {
    return (
      <ScreenContainer scrollable={false}>
        <ScreenHeader title="Quotation" icon="quotation" showBackButton onBackPress={() => navigation.goBack()} safeAreaTop={false} />
        <EmptyState
          icon="warning"
          title="Quotation not found"
          message="This request may have been removed."
          action={<PrimaryButton title="Go back" onPress={() => navigation.goBack()} />}
        />
      </ScreenContainer>
    );
  }

  const status = deriveExpiredStatus(quotation);
  const editing = canSend || canRevise;

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title={`${quotation.id}`}
        subtitle={quotationServiceLabel(quotation.serviceType)}
        icon="quotation"
        showBackButton
        onBackPress={() => navigation.goBack()}
        safeAreaTop={false}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Request summary */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Request</Text>
            <StatusBadge status={quotationStatusLabel(status)} />
          </View>
          <SummaryRow label="Customer" value={`${quotation.companyName ?? quotation.customerName} (${quotation.customerName})`} />
          <SummaryRow label="Phone" value={quotation.customerPhone || 'Not provided'} />
          <SummaryRow label="Service" value={quotationServiceLabel(quotation.serviceType)} />
          <SummaryRow label="Site" value={quotation.siteLocation ?? 'Not specified'} />
          <SummaryRow label="Requested" value={formatDay(quotation.requestedDate)} />
          {quotation.revisionOf ? <SummaryRow label="Revises" value={quotation.revisionOf} /> : null}
          {quotation.validUntil ? <SummaryRow label="Valid until" value={formatDay(quotation.validUntil)} /> : null}
          {quotation.convertedOrderId ? <SummaryRow label="Order" value={quotation.convertedOrderId} /> : null}
          {quotation.rejectionReason ? <SummaryRow label="Declined" value={quotation.rejectionReason} /> : null}
          <Text style={[styles.scope, { color: colors.textSecondary }]}>{quotation.scopeDescription}</Text>
          {quotation.attachmentUris && quotation.attachmentUris.length > 0 ? (
            <View style={styles.attachmentRow}>
              {quotation.attachmentUris.map(uri => (
                <Image key={uri} source={{ uri }} style={styles.attachment} />
              ))}
            </View>
          ) : null}
        </View>

        {/* Lifecycle actions */}
        <View style={styles.actionRow}>
          {quotation.status === 'submitted' ? (
            <SecondaryButton
              title="Start Review"
              variant="outline"
              onPress={() => run('Review started', async () => { await startReview(quotation.id); return 'The request is now under review.'; })}
              loading={busy}
              style={styles.action}
            />
          ) : null}
          {canConvert ? (
            <PrimaryButton
              title="Convert to Order"
              onPress={handleConvert}
              loading={busy}
              icon="orders"
              style={styles.action}
            />
          ) : null}
        </View>

        {/* Line-item builder */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {canRevise ? 'Revise quote' : canSend ? 'Build the quote' : 'Quoted line items'}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {drafts.map((draft, index) => {
            const priced = normalized.find(
              item => item.id === draft.id || item.description === draft.description.trim()
            );
            return (
              <View key={draft.id} style={styles.lineBlock}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.lineTitle, { color: colors.text }]}>Item {index + 1}</Text>
                  {editing && drafts.length > 1 ? (
                    <TouchableOpacity
                      onPress={() => removeDraft(draft.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove item ${index + 1}`}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Icon name="delete" size={17} color={colors.error} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <FormInput
                  label="Description"
                  value={draft.description}
                  onChangeText={text => updateDraft(draft.id, { description: text })}
                  placeholder="e.g. 50 Ton Crane - 3 days"
                  editable={editing}
                />
                <View style={styles.inputRow}>
                  <View style={styles.inputCol}>
                    <FormInput
                      label="Quantity"
                      value={draft.quantity}
                      onChangeText={text => updateDraft(draft.id, { quantity: text })}
                      keyboardType="decimal-pad"
                      editable={editing}
                    />
                  </View>
                  <View style={styles.inputCol}>
                    <FormInput
                      label="Unit"
                      value={draft.unit}
                      onChangeText={text => updateDraft(draft.id, { unit: text })}
                      placeholder="day"
                      editable={editing}
                    />
                  </View>
                </View>
                <FormInput
                  label="Rate"
                  value={draft.rate}
                  onChangeText={text => updateDraft(draft.id, { rate: text })}
                  placeholder="e.g. 4800"
                  keyboardType="decimal-pad"
                  editable={editing}
                />
                <Text style={[styles.lineAmount, { color: colors.primary }]}>
                  {`Amount: ${formatCurrency(priced?.amount ?? 0)}`}
                </Text>
              </View>
            );
          })}
          {editing ? (
            <SecondaryButton
              title="Add Line Item"
              variant="outline"
              icon="add"
              onPress={() => setDrafts(current => [...current, newDraft()])}
              style={styles.action}
            />
          ) : null}
        </View>

        {/* Totals + validity */}
        <View style={[styles.card, { backgroundColor: colors.surfaceLight, borderColor: colors.border }]}>
          <SummaryRow label="Subtotal" value={formatCurrency(totals.subtotal)} />
          <SummaryRow label={`VAT (${vatPercent}%)`} value={formatCurrency(totals.vatAmount)} />
          <SummaryRow label="Total" value={formatCurrency(totals.totalAmount)} strong />
          {editing ? (
            <FormInput
              label="Valid until (YYYY-MM-DD)"
              value={validUntil}
              onChangeText={setValidUntil}
              placeholder="e.g. 2026-10-10"
            />
          ) : null}
        </View>

        <View style={styles.actionRow}>
          {canSend ? (
            <PrimaryButton title="Send Quote" onPress={handleSend} loading={busy} icon="mail" style={styles.action} />
          ) : null}
          {canRevise ? (
            <PrimaryButton title="Revise Quote" onPress={handleRevise} loading={busy} icon="edit" style={styles.action} />
          ) : null}
        </View>
        {!canSend && !canRevise ? (
          <Text style={[styles.muted, { color: colors.textMuted }]}>
            This quotation is closed. A revision can be issued once the customer has responded or the quote has expired.
          </Text>
        ) : null}

        {/* Internal notes */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Internal notes</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <FormInput
            label="Notes (admin only)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Margin, rate card reference, follow-ups..."
            multiline
            numberOfLines={3}
          />
          <PrimaryButton title="Save Notes" onPress={handleNotes} loading={busy} icon="check" />
        </View>

        {/* History */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>History</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {(quotation.statusHistory ?? []).map((event, index) => (
            <View key={`${event.status}-${index}`} style={styles.historyRow}>
              <View style={[styles.historyDot, { backgroundColor: colors.primary }]} />
              <View style={styles.historyText}>
                <Text style={[styles.historyStatus, { color: colors.text }]}>{event.status}</Text>
                <Text style={[styles.muted, { color: colors.textMuted }]}>{event.at}</Text>
                {event.note ? <Text style={[styles.muted, { color: colors.textSecondary }]}>{event.note}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  summaryLabel: { fontSize: 13 },
  summaryLabelStrong: { fontSize: 15, fontWeight: '800' },
  summaryValue: { flex: 1, fontSize: 13, fontWeight: '700', textAlign: 'right', marginLeft: 12 },
  summaryValueStrong: { flex: 1, fontSize: 15, fontWeight: '800', textAlign: 'right', marginLeft: 12 },
  scope: { fontSize: 13, lineHeight: 19, marginTop: 10 },
  attachmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  attachment: { width: 84, height: 84, borderRadius: 10 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  action: { marginTop: 4, marginBottom: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  lineBlock: { marginBottom: 6, paddingBottom: 6 },
  lineTitle: { fontSize: 12, fontWeight: '800' },
  inputRow: { flexDirection: 'row', gap: 10 },
  inputCol: { flex: 1 },
  lineAmount: { fontSize: 13, fontWeight: '800', marginBottom: 8 },
  muted: { fontSize: 12, lineHeight: 17, marginBottom: 10 },
  historyRow: { flexDirection: 'row', gap: 10, paddingVertical: 7 },
  historyDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  historyText: { flex: 1 },
  historyStatus: { fontSize: 13, fontWeight: '700', textTransform: 'capitalize' },
});

export default AdminRFQDetails;