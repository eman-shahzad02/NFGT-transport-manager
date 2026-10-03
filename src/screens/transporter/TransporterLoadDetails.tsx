import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  TouchableOpacity,
  Linking,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { Bid, Customer, Load } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import {
  bidForLoad,
  deriveBidStatus,
  findReverseLoads,
  isBookmarked,
  loadTransporterSnapshot,
  placeBid,
  reviseBid,
  toggleBookmark,
  TransporterSnapshot,
} from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import FormInput from '../../components/forms/FormInput';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';
import ShareButton from '../../components/ui/ShareButton';
import { buildLoadShareText } from '../../utils/whatsappShare';

type LoadDetailsProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterLoadDetails'
>;

type BidModalStep = 'form' | 'review' | 'success';

const TemperatureHint: React.FC<{ load: Load }> = ({ load }) => {
  const isReefer = load.truckType.toLowerCase().includes('reefer');
  if (!isReefer) return null;
  return (
    <InfoRow label="Temperature" value="Chilled 2–8 °C (reefer)" />
  );
};

const InfoRow: React.FC<{ label: string; value: string; icon?: string }> = ({
  label,
  value,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
};

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const TransporterLoadDetails: React.FC<LoadDetailsProps> = ({ route, navigation }) => {
  const { loadId } = route.params;
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [modalStep, setModalStep] = useState<BidModalStep | null>(null);
  const [amount, setAmount] = useState('');
  const [trucksCount, setTrucksCount] = useState('');
  const [etaDays, setEtaDays] = useState('');
  const [message, setMessage] = useState('');
  const [bidError, setBidError] = useState('');
  const [saving, setSaving] = useState(false);
  const [submittedBid, setSubmittedBid] = useState<Bid | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [snap, custs] = await Promise.all([
        loadTransporterSnapshot(user),
        dataRepository.getCustomers(),
      ]);
      setSnapshot(snap);
      setCustomers(custs);
    } catch (error) {
      console.error('Error loading load details:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const loadRecord: Load | null = useMemo(
    () => snapshot?.loads.find(l => l.id === loadId) ?? null,
    [snapshot, loadId]
  );

  const myBid: Bid | null = useMemo(() => {
    if (!snapshot) return null;
    const raw = bidForLoad(snapshot.bids, loadId);
    if (!raw) return null;
    return { ...raw, status: deriveBidStatus(raw, loadRecord) };
  }, [snapshot, loadId, loadRecord]);

  const customer = useMemo(
    () => customers.find(c => c.id === loadRecord?.customerId) ?? null,
    [customers, loadRecord]
  );

  /** Return Load Suggestions: loads originating where THIS load delivers. */
  const returnSuggestions = useMemo(() => {
    if (!snapshot || !loadRecord) return [];
    const dest = loadRecord.to.split(',')[0].trim().toLowerCase();
    return snapshot.loads.filter(
      l =>
        l.status === 'Available' &&
        l.id !== loadRecord.id &&
        l.from.split(',')[0].trim().toLowerCase() === dest
    );
  }, [snapshot, loadRecord]);

  /**
   * Reverse Load: THIS load originates where one of MY orders delivered, so it
   * is a return leg for me specifically. Distinct from `returnSuggestions`,
   * which matches against this load's destination instead.
   */
  const reverseMatch = useMemo(() => {
    if (!snapshot || !loadRecord) return null;
    return (
      findReverseLoads(snapshot.loads, snapshot.orders).find(
        m => m.load.id === loadRecord.id
      ) ?? null
    );
  }, [snapshot, loadRecord]);

  const handleToggleBookmark = async () => {
    if (!user || !snapshot || !loadRecord) return;
    try {
      await toggleBookmark(user, snapshot.profile, loadRecord.id);
      await load();
    } catch (error) {
      console.error('Failed to update bookmark:', error);
    }
  };

  const openBidForm = () => {
    setAmount(myBid ? String(myBid.amount) : '');
    setTrucksCount(String(loadRecord?.trucks ?? 1));
    setEtaDays(myBid?.etaDays ? String(myBid.etaDays) : '');
    setMessage(myBid?.message ?? '');
    setBidError('');
    setModalStep('form');
  };

  const validateForm = (): boolean => {
    const value = Number(amount);
    const count = Number(trucksCount);
    if (!amount || isNaN(value) || value <= 0) {
      setBidError('Enter your quoted price.');
      return false;
    }
    if (loadRecord && value < loadRecord.minPrice) {
      setBidError(`Minimum acceptable quotation is ${formatMoney(loadRecord.minPrice)}.`);
      return false;
    }
    if (!trucksCount || isNaN(count) || count <= 0) {
      setBidError('Enter the number of trucks you can commit.');
      return false;
    }
    setBidError('');
    return true;
  };

  const confirmBid = async () => {
    if (!user || !loadRecord) return;
    setSaving(true);
    try {
      const input = {
        amount: Number(amount),
        trucks: Number(trucksCount),
        etaDays: etaDays ? Number(etaDays) : undefined,
        message,
      };
      const bid = myBid
        ? await reviseBid(user, myBid, loadRecord, input)
        : await placeBid(user, loadRecord, input);
      setSubmittedBid(bid);
      setModalStep('success');
      await load();
    } catch (error) {
      console.error('Failed to place bid:', error);
      setBidError('Could not submit the bid. Please retry.');
      setModalStep('form');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Load Details" />
        <LoadingState message="Loading load…" />
      </View>
    );
  }

  if (!loadRecord) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader
          title="Load Details"
          rightAction={
            <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
              <Text style={[styles.doneText, { color: colors.primary }]}>Close</Text>
            </TouchableOpacity>
          }
        />
        <EmptyState
          icon="loads"
          title="Load unavailable"
          message="This load is no longer on the marketplace board."
        />
      </View>
    );
  }

  const bookmarked = isBookmarked(snapshot?.profile ?? null, loadRecord.id);
  const postedAt = loadRecord.createdAt
    ? new Date(loadRecord.createdAt).toISOString().slice(0, 10)
    : loadRecord.date;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Load Details"
        subtitle={`${loadRecord.id} · posted ${postedAt}`}
        rightAction={
          <View style={styles.headerActions}>
            <ShareButton
              compact
              label={`Share load ${loadRecord.id} on WhatsApp`}
              text={buildLoadShareText(loadRecord, customer?.name ?? loadRecord.customerName)}
            />
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={handleToggleBookmark}
              style={[
                styles.bookmarkBtn,
                { borderColor: colors.border, backgroundColor: colors.surfaceLight },
              ]}
            >
              <Icon
                name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={bookmarked ? colors.accent : colors.text}
              />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Route + price hero */}
        <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.heroRouteRow}>
            <View style={styles.cityCol}>
              <Icon name="location" size={15} color={colors.success} />
              <Text style={[styles.city, { color: colors.text }]} numberOfLines={2}>
                {loadRecord.from}
              </Text>
            </View>
            <View style={styles.routeLine}>
              <View style={[styles.routeDash, { backgroundColor: colors.border }]} />
              <Icon name="vehicle" size={18} color={colors.primary} />
              <View style={[styles.routeDash, { backgroundColor: colors.border }]} />
            </View>
            <View style={styles.cityCol}>
              <Icon name="location" size={15} color={colors.error} />
              <Text style={[styles.city, { color: colors.text }]} numberOfLines={2}>
                {loadRecord.to}
              </Text>
            </View>
          </View>
          <View style={styles.heroMeta}>
            <Text style={[styles.heroPrice, { color: colors.secondary }]}>
              Listed: {loadRecord.price}
            </Text>
            <StatusBadge status={loadRecord.status} />
          </View>
        </View>

        <SectionCard title="Schedule & Vehicle">
          <InfoRow label="Pickup" value={loadRecord.pickupDate ?? loadRecord.date} />
          <InfoRow label="Category" value={loadRecord.category} />
          <InfoRow label="Vehicle Required" value={loadRecord.truckType} />
          <InfoRow label="Trucks Needed" value={String(loadRecord.trucks)} />
          <InfoRow label="Min Quotation" value={formatMoney(loadRecord.minPrice)} />
          <TemperatureHint load={loadRecord} />
        </SectionCard>

        <SectionCard title="Cargo">
          <InfoRow label="Description" value={loadRecord.cargo} />
          <InfoRow
            label="Weight"
            value={loadRecord.weightTons ? `${loadRecord.weightTons} tons` : 'Not specified'}
          />
          <InfoRow label="State / Region" value={loadRecord.state} />
        </SectionCard>
        {/* Loading & unloading + documents + shipper */}
        <SectionCard title="Loading & Unloading">
          <InfoRow label="Loading Point" value={loadRecord.from} />
          <InfoRow label="Unloading Point" value={loadRecord.to} />
          <InfoRow
            label="Handling"
            value={loadRecord.notes?.trim() || 'Standard handling — no special instructions recorded.'}
          />
        </SectionCard>

        <SectionCard title="Documents">
          <View style={styles.docNoteRow}>
            <Icon name="documents" size={16} color={colors.info} />
            <Text style={[styles.docNoteText, { color: colors.textSecondary }]}>
              Waybill and permit documents are shared by{' '}
              {loadRecord.customerName ?? 'the shipper'} once your bid is accepted.
            </Text>
          </View>
        </SectionCard>

        <SectionCard title="Shipper">
          <InfoRow label="Customer" value={loadRecord.customerName ?? 'Marketplace customer'} />
          {customer && <InfoRow label="Phone" value={customer.phone} />}
          {customer && (
            <TouchableOpacity
              style={[styles.callBtn, { borderColor: colors.primary }]}
              onPress={() =>
                Linking.openURL(`tel:${customer.phone.replace(/[^+\d]/g, '')}`).catch(() => {})
              }
            >
              <Icon name="phone" size={16} color={colors.primary} />
              <Text style={[styles.callText, { color: colors.primary }]}>Call shipper</Text>
            </TouchableOpacity>
          )}
        </SectionCard>

        {/* My bid status */}
        {myBid && (
          <TouchableOpacity
            style={[styles.bidStatusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => navigation.navigate('TransporterBidDetails', { bidId: myBid.id })}
            activeOpacity={0.85}
          >
            <View style={styles.bidStatusTop}>
              <Text style={[styles.bidStatusTitle, { color: colors.text }]}>
                Your quotation: {formatMoney(myBid.amount)}
              </Text>
              <StatusBadge status={myBid.status} />
            </View>
            <Text style={[styles.bidStatusMeta, { color: colors.textSecondary }]}>
              {myBid.id} · {myBid.trucks ?? 1} truck(s)
              {myBid.etaDays ? ` · ${myBid.etaDays} day delivery` : ''} — tap to view & revise
            </Text>
          </TouchableOpacity>
        )}

        {/* Primary action */}
        {!myBid && loadRecord.status === 'Available' && (
          <PrimaryButton title="Submit Bid" onPress={openBidForm} style={styles.cta} />
        )}
        {myBid && myBid.status === 'pending' && (
          <PrimaryButton title="Revise Bid" onPress={openBidForm} style={styles.cta} />
        )}

        {/* Reverse Load — why THIS load is a return leg for me. */}
        {reverseMatch && (
          <View
            style={[
              styles.reverseBadgeCard,
              { backgroundColor: `${colors.accent}14`, borderColor: colors.accent },
            ]}
          >
            <View style={[styles.reverseBadgeIcon, { backgroundColor: `${colors.accent}1A` }]}>
              <Icon name="route" size={16} color={colors.accent} />
            </View>
            <View style={styles.flex1}>
              <Text style={[styles.reverseBadgeTitle, { color: colors.accent }]}>
                Reverse Load
              </Text>
              <Text style={[styles.reverseBadgeBody, { color: colors.textSecondary }]}>
                Matches your delivery to{' '}
                {reverseMatch.matchedCity.split(',')[0]} ({reverseMatch.matchedOrderId}) —
                pick it up on the way back instead of running empty.
              </Text>
            </View>
          </View>
        )}

        {/* Return Load Suggestions */}
        {returnSuggestions.length > 0 && (
          <View style={styles.reverseWrap}>
            <Text style={[styles.sectionTitleOut, { color: colors.text }]}>
              Return Load Suggestions
            </Text>
            <Text style={[styles.reverseHint, { color: colors.textSecondary }]}>
              Available loads originating in {loadRecord.to.split(',')[0]} — keep your truck
              earning on the way back.
            </Text>
            {returnSuggestions.slice(0, 3).map(l => (
              <TouchableOpacity
                key={l.id}
                style={[styles.reverseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => navigation.push('TransporterLoadDetails', { loadId: l.id })}
                activeOpacity={0.85}
              >
                <View style={styles.reverseIcon}>
                  <Icon name="route" size={15} color={colors.accent} />
                </View>
                <View style={styles.reverseMain}>
                  <Text style={[styles.reverseRoute, { color: colors.text }]} numberOfLines={1}>
                    {l.from} → {l.to}
                  </Text>
                  <Text style={[styles.reverseMeta, { color: colors.textSecondary }]}>
                    {l.truckType} · {l.price}
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
      {/* Bid modal: form → review → success */}
      <Modal
        visible={modalStep !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setModalStep(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {modalStep === 'form' && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {myBid ? 'Revise Bid' : 'Submit Bid'} · {loadRecord.id}
                </Text>
                <Text style={[styles.modalRoute, { color: colors.textSecondary }]} numberOfLines={1}>
                  {loadRecord.from} → {loadRecord.to} · Listed: {loadRecord.price}
                </Text>
                <FormInput
                  label="Your Quotation *"
                  value={amount}
                  onChangeText={setAmount}
                  placeholder={`min ${loadRecord.minPrice}`}
                  keyboardType="number-pad"
                  error={bidError || undefined}
                />
                <View style={styles.bidRow}>
                  <View style={styles.flex1}>
                    <FormInput
                      label="Trucks *"
                      value={trucksCount}
                      onChangeText={setTrucksCount}
                      placeholder="1"
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={styles.flex1}>
                    <FormInput
                      label="Delivery Days"
                      value={etaDays}
                      onChangeText={setEtaDays}
                      placeholder="e.g. 4"
                      keyboardType="number-pad"
                    />
                  </View>
                </View>
                <FormInput
                  label="Message to Shipper"
                  value={message}
                  onChangeText={setMessage}
                  placeholder="Fleet availability, loading help…"
                  multiline
                  numberOfLines={2}
                />
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={() => setModalStep(null)}
                  >
                    <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
                  </TouchableOpacity>
                  <PrimaryButton
                    title="Review"
                    onPress={() => {
                      if (validateForm()) setModalStep('review');
                    }}
                    style={styles.saveBtn}
                  />
                </View>
              </>
            )}

            {modalStep === 'review' && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Review Your Bid</Text>
                <Text style={[styles.modalRoute, { color: colors.textSecondary }]} numberOfLines={1}>
                  {loadRecord.from} → {loadRecord.to}
                </Text>
                <View style={[styles.reviewCard, { borderColor: colors.border }]}>
                  <InfoRow label="Quotation" value={formatMoney(Number(amount))} />
                  <InfoRow label="Trucks" value={trucksCount} />
                  <InfoRow label="Delivery" value={etaDays ? `${etaDays} day(s)` : 'Flexible'} />
                  {!!message.trim() && <InfoRow label="Note" value={message.trim()} />}
                </View>
                <Text style={[styles.reviewNote, { color: colors.textMuted }]}>
                  {myBid
                    ? 'Your previous quotation will be withdrawn and replaced by this one.'
                    : 'The shipper is notified immediately and responds under your bids.'}
                </Text>
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={() => setModalStep('form')}
                  >
                    <Text style={[styles.cancelText, { color: colors.text }]}>Edit</Text>
                  </TouchableOpacity>
                  <PrimaryButton
                    title={saving ? 'Submitting…' : 'Confirm Bid'}
                    onPress={confirmBid}
                    disabled={saving}
                    style={styles.saveBtn}
                  />
                </View>
              </>
            )}

            {modalStep === 'success' && (
              <View style={styles.successWrap}>
                <Icon name="check-circle" size={54} color={colors.success} />
                <Text style={[styles.successTitle, { color: colors.text }]}>
                  Bid Submitted
                </Text>
                <Text style={[styles.successMsg, { color: colors.textSecondary }]}>
                  {formatMoney(Number(amount))} quoted for {loadRecord.from} → {loadRecord.to}.
                  Track responses under My Bids.
                </Text>
                <PrimaryButton
                  title="View My Bids"
                  onPress={() => {
                    setModalStep(null);
                    navigation.navigate('TransporterMyBids');
                  }}
                  style={styles.successBtn}
                />
                <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => setModalStep(null)}>
                  <Text style={[styles.successLater, { color: colors.textSecondary }]}>
                    Stay on this load
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex1: { flex: 1 },
  scroll: { paddingBottom: 24, ...SCREEN_WIDTH },
  doneText: { fontSize: 14, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
  },
  heroRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cityCol: { flex: 1, gap: 3 },
  city: { fontSize: 15, fontWeight: '800' },
  routeLine: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  routeDash: { width: 2, height: 16, borderRadius: 1 },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.15)',
  },
  heroPrice: { fontSize: 16, fontWeight: '800' },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  sectionTitle: {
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
  docNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 10,
  },
  docNoteText: { fontSize: 12.5, lineHeight: 17, flex: 1 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 9,
    paddingVertical: 9,
    marginTop: 4,
    marginBottom: 10,
  },
  callText: { fontSize: 13, fontWeight: '700' },
  bidStatusCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
    marginHorizontal: 16,
    marginTop: 12,
  },
  bidStatusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bidStatusTitle: { fontSize: 14.5, fontWeight: '800', flex: 1 },
  bidStatusMeta: { fontSize: 11.5, marginTop: 4 },
  cta: { marginHorizontal: 16, marginTop: 12 },
  reverseWrap: { marginTop: 20 },
  reverseBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
  },
  reverseBadgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reverseBadgeTitle: { fontSize: 13.5, fontWeight: '800' },
  reverseBadgeBody: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  sectionTitleOut: {
    fontSize: 15,
    fontWeight: '800',
    marginHorizontal: 16,
    marginBottom: 4,
  },
  reverseHint: {
    fontSize: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    lineHeight: 16,
  },
  reverseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  reverseIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(212,140,54,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reverseMain: { flex: 1 },
  reverseRoute: { fontSize: 13.5, fontWeight: '700' },
  reverseMeta: { fontSize: 11.5, marginTop: 1 },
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
  modalRoute: { fontSize: 13, marginTop: 3, marginBottom: 12 },
  bidRow: { flexDirection: 'row', gap: 10 },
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
  reviewCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  reviewNote: { fontSize: 11.5, marginTop: 10, lineHeight: 16 },
  successWrap: { alignItems: 'center', paddingVertical: 16 },
  successTitle: { fontSize: 20, fontWeight: '800', marginTop: 12 },
  successMsg: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 18,
  },
  successBtn: { alignSelf: 'stretch' },
  successLater: { fontSize: 13, fontWeight: '600', marginTop: 14 },
});

export default TransporterLoadDetails;

