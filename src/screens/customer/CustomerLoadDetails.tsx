import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { CustomerStackParamList } from '../../types/navigation';
import { Bid, Load } from '../../types/data';
import {
  acceptBid,
  bidsForCustomerLoads,
  rejectBid,
} from '../../services/customerService';
import { dataRepository } from '../../services/dataRepository';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ShareButton from '../../components/ui/ShareButton';
import { buildLoadShareText } from '../../utils/whatsappShare';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PrimaryButton from '../../components/ui/PrimaryButton';
import { RouteLine } from './customerWidgets';
import { formatMoney } from '../driver/driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type DetailsProps = NativeStackScreenProps<
  CustomerStackParamList,
  'CustomerLoadDetails'
>;

/**
 * Load details + bid review. This is where the customer completes the
 * marketplace loop: compare transporter quotations and award the load.
 * Accepting a bid creates/updates the real order in the shared repository.
 */
const CustomerLoadDetails: React.FC<DetailsProps> = ({ route, navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { loadId } = route.params;
  const goBack = useBackNavigation(() =>
    navigation.navigate('CustomerTabs', { screen: 'CustomerHome' })
  );
  const [loading, setLoading] = useState(true);
  const [load, setLoad] = useState<Load | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [acceptTarget, setAcceptTarget] = useState<Bid | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Bid | null>(null);
  const [working, setWorking] = useState(false);

  const load_ = useCallback(async () => {
    if (!user) return;
    try {
      const [loads, allBids] = await Promise.all([
        dataRepository.getLoads(),
        dataRepository.getBids(),
      ]);
      const mine = loads.find(l => l.id === loadId) ?? null;
      setLoad(mine);
      setBids(bidsForCustomerLoads(allBids, mine ? [mine] : []).map(x => x.bid));
    } catch (e) {
      console.error('Error loading load details:', e);
    } finally {
      setLoading(false);
    }
  }, [user, loadId]);

  useFocusEffect(
    useCallback(() => {
      load_();
    }, [load_])
  );

  const assignedBid = useMemo(
    () => bids.find(b => b.status === 'accepted') ?? null,
    [bids]
  );
  const pendingBids = useMemo(
    () => bids.filter(b => b.status === 'pending'),
    [bids]
  );
  const canAward = !!load && load.status !== 'Cancelled' && !assignedBid;

  const handleAccept = async () => {
    const bid = acceptTarget;
    if (!bid || !user) return;
    setWorking(true);
    try {
      const loads = await dataRepository.getLoads();
      await acceptBid(user, bid, loads);
      setAcceptTarget(null);
      await load_();
    } catch (e) {
      console.error('Failed to accept bid:', e);
    } finally {
      setWorking(false);
    }
  };

  const handleReject = async () => {
    const bid = rejectTarget;
    if (!bid || !user) return;
    setWorking(true);
    try {
      await rejectBid(user, bid);
      setRejectTarget(null);
      await load_();
    } catch (e) {
      console.error('Failed to reject bid:', e);
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity
            onPress={goBack}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <LoadingState message="Loading load details…" />
      </View>
    );
  }

  if (!load) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity
            onPress={goBack}
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <EmptyState
          icon="loads-outline"
          title="Load not found"
          message="This transport request may have been removed."
          action={
            <PrimaryButton title="Go back" onPress={() => navigation.goBack()} />
          }
        />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={goBack}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Icon name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Load Details</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Load summary */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardTopRow}>
            <Text style={[styles.loadId, { color: colors.textMuted }]}>{load.id}</Text>
            <StatusBadge status={load.status} />
          </View>
          <RouteLine origin={load.from} destination={load.to} />
          <View style={styles.infoGrid}>
            <InfoLine label="Cargo" value={load.cargo} />
            <InfoLine label="Trucks" value={`${load.trucks} × ${load.truckType}`} />
            {load.weightTons != null && (
              <InfoLine label="Weight" value={`${load.weightTons} tons`} />
            )}
            <InfoLine label="Pickup date" value={load.pickupDate ?? load.date} />
            <InfoLine label="Category" value={load.category} />
            {load.state ? <InfoLine label="Region" value={load.state} /> : null}
          </View>
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>
              {assignedBid ? 'Awarded at' : 'Budget'}
            </Text>
            <Text style={[styles.price, { color: colors.primary }]}>
              {load.price ||
                (load.minPrice ? `From ${formatMoney(load.minPrice)}` : 'Pending quotes')}
            </Text>
          </View>
          {!!load.notes && (
            <Text style={[styles.notes, { color: colors.textSecondary }]}>
              “{load.notes}”
            </Text>
          )}
        </View>

        <ShareButton
          text={buildLoadShareText(load, load.customerName)}
          label={`Share load ${load.id} on WhatsApp`}
        />

        {/* Awarded transporter banner */}
        {assignedBid && (
          <View
            style={[
              styles.awardedCard,
              { backgroundColor: colors.surface, borderColor: colors.success },
            ]}
          >
            <Icon name="check-circle" size={20} color={colors.success} />
            <View style={styles.flex1}>
              <Text style={[styles.awardedTitle, { color: colors.text }]}>
                Awarded to {assignedBid.transporterName}
              </Text>
              <Text style={[styles.awardedSub, { color: colors.textSecondary }]}>
                {formatMoney(assignedBid.amount)} · Order created — follow it under Orders
              </Text>
            </View>
          </View>
        )}

        {/* Quotations */}
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {bids.length === 0 ? 'Quotations' : `Quotations (${bids.length})`}
          </Text>
        </View>

        {bids.length === 0 ? (
          <EmptyState
            icon="note"
            title="No bids yet"
            message="Transporters watching the marketplace will send quotations here."
          />
        ) : (
          bids.map(bid => (
            <View
              key={bid.id}
              style={[
                styles.bidCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.bidTopRow}>
                <View style={styles.flex1}>
                  <Text
                    style={[styles.bidCarrier, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {bid.transporterName}
                  </Text>
                  <Text style={[styles.bidMeta, { color: colors.textSecondary }]}>
                    {bid.id}
                    {bid.truckType ? ` · ${bid.truckType}` : ''}
                    {bid.trucks ? ` · ${bid.trucks} truck(s)` : ''}
                    {bid.etaDays ? ` · delivers in ${bid.etaDays} day(s)` : ''}
                  </Text>
                </View>
                <StatusBadge status={bid.status} />
              </View>

              <Text style={[styles.bidAmount, { color: colors.secondary }]}>
                {formatMoney(bid.amount)}
              </Text>

              {!!bid.message && (
                <Text style={[styles.bidMessage, { color: colors.textSecondary }]}>
                  “{bid.message}”
                </Text>
              )}

              {bid.status === 'pending' && canAward && (
                <View style={styles.bidActions}>
                  <TouchableOpacity
                    style={[
                      styles.bidBtn,
                      styles.rejectBtn,
                      { borderColor: colors.error },
                    ]}
                    onPress={() => setRejectTarget(bid)}
                  >
                    <Text style={[styles.rejectText, { color: colors.error }]}>
                      Reject
                    </Text>
                  </TouchableOpacity>
                  <PrimaryButton
                    title="Accept Bid"
                    onPress={() => setAcceptTarget(bid)}
                    style={styles.acceptBtn}
                  />
                </View>
              )}
            </View>
          ))
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* MODALS_START */}
      <ConfirmModal
        visible={acceptTarget !== null}
        type="info"
        title="Award this load?"
        message={
          acceptTarget
            ? `${acceptTarget.transporterName} will fulfil ${load.id} for ${formatMoney(acceptTarget.amount)}. Other pending bids are declined automatically.`
            : ''
        }
        confirmText={working ? 'Awarding…' : 'Accept Bid'}
        onCancel={() => setAcceptTarget(null)}
        onConfirm={handleAccept}
      />

      <ConfirmModal
        visible={rejectTarget !== null}
        title="Decline this quotation?"
        message={
          rejectTarget
            ? `${rejectTarget.transporterName}'s ${formatMoney(rejectTarget.amount)} quotation will be declined.`
            : ''
        }
        confirmText="Decline"
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleReject}
      />
      {/* MODALS_END */}
    </View>
  );
};

const InfoLine: React.FC<{ label: string; value: string }> = ({ label, value }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.infoLine}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value || '—'}
      </Text>
    </View>
  );
};

export default CustomerLoadDetails;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flex1: { flex: 1 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  scroll: { paddingBottom: 32 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  loadId: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
  infoGrid: { marginTop: 4 },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 10,
  },
  infoLabel: { fontSize: 13.5, flexShrink: 1 },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 12,
  },
  priceLabel: { fontSize: 13 },
  price: { fontSize: 17, fontWeight: '800' },
  notes: { fontSize: 12.5, fontStyle: 'italic', marginTop: 10, lineHeight: 17 },
  awardedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 13,
    marginHorizontal: 16,
    marginTop: 12,
  },
  awardedTitle: { fontSize: 14, fontWeight: '800' },
  awardedSub: { fontSize: 12, marginTop: 2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  bidCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  bidTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  bidCarrier: { fontSize: 15, fontWeight: '800' },
  bidMeta: { fontSize: 11.5, marginTop: 2 },
  bidAmount: { fontSize: 18, fontWeight: '800', marginTop: 8 },
  bidMessage: {
    fontSize: 12.5,
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 17,
  },
  bidActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.15)',
    paddingTop: 12,
  },
  bidBtn: {
    borderWidth: 1.5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  rejectBtn: { flex: 1 },
  rejectText: { fontSize: 14, fontWeight: '700' },
  acceptBtn: { flex: 1 },
});
