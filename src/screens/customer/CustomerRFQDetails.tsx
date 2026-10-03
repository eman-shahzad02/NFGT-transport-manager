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
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Quotation, RFQLineItem } from '../../types/data';
import ShareButton from '../../components/ui/ShareButton';
import { buildQuotationShareText } from '../../utils/whatsappShare';
import {
  QUOTATION_STATUS_FLOW,
  deriveExpiredStatus,
  loadCustomerQuotations,
  quotationServiceLabel,
  quotationStatusLabel,
  respondToQuote,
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

type Props = NativeStackScreenProps<CustomerStackParamList, 'CustomerRFQDetails'>;

function formatDay(value?: string): string {
  if (!value) return 'Not specified';
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(LOCALE.localeTag, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDateTime(value?: string): string {
  if (!value) return '-';
  const parsed = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(LOCALE.localeTag, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DetailRow: React.FC<{ icon: 'location' | 'calendar' | 'receipt' | 'phone' | 'note'; label: string; value: string }> = ({ icon, label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={17} color={colors.textSecondary} />
      <Text style={[styles.infoLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.textSecondary }]} numberOfLines={2}>{value}</Text>
    </View>
  );
};

const CustomerRFQDetails: React.FC<Props> = ({ navigation, route }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const mine = await loadCustomerQuotations(user);
      setQuotation(mine.find(item => item.id === route.params.quotationId) ?? null);
    } catch (error) {
      console.error('Error loading quotation:', error);
    } finally {
      setLoading(false);
    }
  }, [user, route.params.quotationId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const respond = async (accept: boolean) => {
    if (!quotation) return;
    setBusy(true);
    try {
      await respondToQuote(quotation.id, accept, rejectionReason);
      setRejecting(false);
      setRejectionReason('');
      await load();
      Alert.alert(
        accept ? 'Quote accepted' : 'Quote declined',
        accept
          ? 'Operations has been notified and will confirm the booking.'
          : 'Operations has been notified. Thank you for your response.'
      );
    } catch (error) {
      console.error('Error responding to quotation:', error);
      Alert.alert('Could not save your response', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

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
        <ScreenHeader
          title="Quotation"
          icon="quotation"
          showBackButton
          onBackPress={() => navigation.goBack()}
          safeAreaTop={false}
        />
        <EmptyState
          icon="warning"
          title="Quotation not found"
          message="This request may belong to another account or was removed."
          action={<PrimaryButton title="Go back" onPress={() => navigation.goBack()} />}
        />
      </ScreenContainer>
    );
  }

  const status = deriveExpiredStatus(quotation);
  const awaitingResponse = status === 'quoted' || status === 'negotiating';
  const currentIndex = QUOTATION_STATUS_FLOW.indexOf(
    status as (typeof QUOTATION_STATUS_FLOW)[number]
  );
  const lineItems: RFQLineItem[] = quotation.lineItems ?? [];
  const historyFor = (value: string) => quotation.statusHistory?.find(event => event.status === value);

  return (
    <ScreenContainer scrollable={false}>
      <ScreenHeader
        title="Quotation"
        subtitle={`${quotation.id} · ${quotationServiceLabel(quotation.serviceType)}`}
        icon="quotation"
        showBackButton
        onBackPress={() => navigation.goBack()}
        safeAreaTop={false}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status summary */}
        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.statusId, { color: colors.textMuted }]}>{quotation.id}</Text>
            <StatusBadge status={quotationStatusLabel(status)} />
          </View>
          <Text style={[styles.statusTitle, { color: colors.text }]}>
            {quotationServiceLabel(quotation.serviceType)}
          </Text>
          {quotation.totalAmount !== undefined ? (
            <>
              <Text style={[styles.total, { color: colors.primary }]}>{formatCurrency(quotation.totalAmount)}</Text>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                {quotation.validUntil ? `Valid until ${formatDay(quotation.validUntil)}` : 'Total quoted amount'}
              </Text>
            </>
          ) : (
            <Text style={[styles.muted, { color: colors.textSecondary }]}>
              Operations is reviewing your request and will price it shortly.
            </Text>
          )}
          {quotation.revisionOf ? (
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              This quote revises {quotation.revisionOf}.
            </Text>
          ) : null}
        </View>

        <ShareButton
          text={buildQuotationShareText(quotation, quotationServiceLabel(quotation.serviceType))}
          label={`Share quotation ${quotation.id} on WhatsApp`}
        />

        {/* Scope */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Scope of work</Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {quotation.scopeDescription}
          </Text>
          <DetailRow icon="location" label="Site" value={quotation.siteLocation ?? 'Not specified'} />
          <DetailRow icon="calendar" label="Requested" value={formatDay(quotation.requestedDate)} />
          {quotation.validUntil ? (
            <DetailRow icon="calendar" label="Valid until" value={formatDay(quotation.validUntil)} />
          ) : null}
          {quotation.companyName ? (
            <DetailRow icon="note" label="Company" value={quotation.companyName} />
          ) : null}
        </View>

        {/* Attachments */}
        {quotation.attachmentUris && quotation.attachmentUris.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Attachments</Text>
            <View style={styles.attachmentRow}>
              {quotation.attachmentUris.map(uri => (
                <Image key={uri} source={{ uri }} style={styles.attachment} />
              ))}
            </View>
          </View>
        ) : null}

        {/* Priced quote */}
        {lineItems.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Quotation breakdown</Text>
            {lineItems.map((item, index) => (
              <View key={item.id} style={styles.lineItem}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.lineDescription, { color: colors.text }]}>{item.description}</Text>
                  <Text style={[styles.lineAmount, { color: colors.primary }]}>
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
                <Text style={[styles.lineMeta, { color: colors.textMuted }]}>
                  {`${item.quantity} ${item.unit} x ${formatCurrency(item.rate)}`}
                </Text>
                {index < lineItems.length - 1 ? (
                  <View style={[styles.lineDivider, { backgroundColor: colors.border }]} />
                ) : null}
              </View>
            ))}
            <View style={[styles.totalBlock, { borderTopColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.totalRowLabel, { color: colors.textSecondary }]}>Subtotal</Text>
                <Text style={[styles.totalRowValue, { color: colors.text }]}>
                  {formatCurrency(quotation.subtotal ?? 0)}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.totalRowLabel, { color: colors.textSecondary }]}>VAT</Text>
                <Text style={[styles.totalRowValue, { color: colors.text }]}>
                  {formatCurrency(quotation.vatAmount ?? 0)}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.grandLabel, { color: colors.text }]}>Total</Text>
                <Text style={[styles.grandValue, { color: colors.primary }]}>
                  {formatCurrency(quotation.totalAmount ?? 0)}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Decision */}
        {awaitingResponse ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Your response</Text>
            {rejecting ? (
              <>
                <FormInput
                  label="Reason (optional)"
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  placeholder="e.g. Budget does not allow this scope"
                  multiline
                  numberOfLines={3}
                />
                <View style={styles.actionRow}>
                  <SecondaryButton
                    title="Confirm Decline"
                    variant="danger"
                    onPress={() => respond(false)}
                    loading={busy}
                    style={styles.action}
                  />
                  <SecondaryButton
                    title="Back"
                    variant="ghost"
                    onPress={() => setRejecting(false)}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.muted, { color: colors.textSecondary }]}>
                  Accepting confirms the work at the quoted price. Operations will convert it into a booking.
                </Text>
                <PrimaryButton
                  title="Accept Quotation"
                  onPress={() => respond(true)}
                  loading={busy}
                  icon="check"
                  style={styles.action}
                />
                <SecondaryButton
                  title="Decline Quotation"
                  variant="outline"
                  onPress={() => setRejecting(true)}
                  style={styles.action}
                />
              </>
            )}
          </View>
        ) : null}

        {/* Outcome */}
        {status === 'accepted' ? (
          <View style={[styles.outcomeCard, { backgroundColor: colors.surface, borderColor: colors.success }]}>
            <Icon name="check-circle" size={20} color={colors.success} />
            <Text style={[styles.outcomeText, { color: colors.text }]}>
              You accepted this quotation{quotation.respondedAt ? ` on ${formatDateTime(quotation.respondedAt)}` : ''}. Operations is confirming the booking.
            </Text>
          </View>
        ) : null}
        {status === 'rejected' ? (
          <View style={[styles.outcomeCard, { backgroundColor: colors.surface, borderColor: colors.error }]}>
            <Icon name="close-circle" size={20} color={colors.error} />
            <Text style={[styles.outcomeText, { color: colors.text }]}>
              You declined this quotation{quotation.respondedAt ? ` on ${formatDateTime(quotation.respondedAt)}` : ''}.
            </Text>
            {quotation.rejectionReason ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>
                Reason: {quotation.rejectionReason}
              </Text>
            ) : null}
          </View>
        ) : null}
        {status === 'expired' ? (
          <View style={[styles.outcomeCard, { backgroundColor: colors.surface, borderColor: colors.warning }]}>
            <Icon name="time" size={20} color={colors.warning} />
            <Text style={[styles.outcomeText, { color: colors.text }]}>
              This quote is no longer valid. Ask operations to issue a revised quotation.
            </Text>
          </View>
        ) : null}
        {status === 'converted' && quotation.convertedOrderId ? (
          <TouchableOpacity
            onPress={() => navigation.navigate('CustomerTrackShipment', { orderId: quotation.convertedOrderId as string })}
            accessibilityRole="button"
            accessibilityLabel={`View order ${quotation.convertedOrderId}`}
            style={[styles.orderLink, { backgroundColor: colors.primary }]}
          >
            <Icon name="orders" size={20} color="#FFFFFF" />
            <View style={styles.orderLinkText}>
              <Text style={[styles.orderLinkTitle, { color: '#FFFFFF' }]}>View the resulting order</Text>
              <Text style={[styles.orderLinkSub, { color: '#FFFFFF' }]}>{quotation.convertedOrderId}</Text>
            </View>
            <Icon name="chevron-right" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}

        {/* Progress */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Progress</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {QUOTATION_STATUS_FLOW.map((step, index) => {
            const event = historyFor(step);
            const reached = currentIndex >= index;
            return (
              <View key={step} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View
                    style={[
                      styles.timelineDot,
                      { borderColor: reached ? colors.success : colors.border, backgroundColor: reached ? colors.success : colors.surface },
                    ]}
                  />
                  {index < QUOTATION_STATUS_FLOW.length - 1 ? (
                    <View style={[styles.timelineLine, { backgroundColor: reached ? colors.success : colors.border }]} />
                  ) : null}
                </View>
                <View style={styles.timelineText}>
                  <Text style={[styles.timelineStatus, { color: reached ? colors.text : colors.textMuted }]}>
                    {quotationStatusLabel(step)}
                  </Text>
                  <Text style={[styles.muted, { color: colors.textSecondary }]}>
                    {event ? formatDateTime(event.at) : reached ? formatDateTime(quotation.createdAt) : 'Pending'}
                  </Text>
                  {event?.note ? (
                    <Text style={[styles.muted, { color: colors.textMuted }]}>{event.note}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusCard: { borderWidth: 1, borderRadius: 16, padding: 17, marginBottom: 14 },
  statusId: { fontSize: 12, fontWeight: '700' },
  statusTitle: { fontSize: 21, fontWeight: '800', marginTop: 5 },
  total: { fontSize: 22, fontWeight: '800', marginTop: 14 },
  totalLabel: { fontSize: 12, marginTop: 3 },
  card: { borderWidth: 1, borderRadius: 14, padding: 15, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  description: { fontSize: 13, lineHeight: 19, marginBottom: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 34, gap: 8 },
  infoLabel: { fontSize: 13, fontWeight: '600', width: 92 },
  infoValue: { flex: 1, fontSize: 13, textAlign: 'right' },
  attachmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  attachment: { width: 88, height: 88, borderRadius: 10 },
  lineItem: { paddingVertical: 9 },
  lineDescription: { flex: 1, fontSize: 13.5, fontWeight: '600', marginRight: 10 },
  lineAmount: { fontSize: 13.5, fontWeight: '800' },
  lineMeta: { fontSize: 12, marginTop: 3 },
  lineDivider: { height: 1, marginTop: 9 },
  totalBlock: { borderTopWidth: 1, marginTop: 8, paddingTop: 11, gap: 7 },
  totalRowLabel: { fontSize: 13 },
  totalRowValue: { fontSize: 13, fontWeight: '700' },
  grandLabel: { fontSize: 15, fontWeight: '800' },
  grandValue: { fontSize: 15, fontWeight: '800' },
  actionRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  action: { marginTop: 12 },
  outcomeCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 14, gap: 6 },
  outcomeText: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  orderLink: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, padding: 15, marginBottom: 14 },
  orderLinkText: { flex: 1 },
  orderLinkTitle: { fontSize: 14, fontWeight: '800' },
  orderLinkSub: { fontSize: 12, marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  muted: { fontSize: 12, marginTop: 2, lineHeight: 17 },
  timelineRow: { flexDirection: 'row', minHeight: 52 },
  timelineRail: { width: 24, alignItems: 'center' },
  timelineDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, marginTop: 2 },
  timelineLine: { width: 2, flex: 1, marginVertical: 3 },
  timelineText: { flex: 1, paddingLeft: 10, paddingBottom: 10 },
  timelineStatus: { fontSize: 14, fontWeight: '700' },
});

export default CustomerRFQDetails;
