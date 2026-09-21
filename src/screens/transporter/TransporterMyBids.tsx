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
import { TransporterStackParamList } from '../../types/navigation';
import { Bid, Load } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import {
  deriveBidStatus,
  loadTransporterSnapshot,
  withdrawBid,
} from '../../services/transporterService';
import { timeAgo } from '../../components/ui/ActivityFeed';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import { ChipGroup, formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type BidsProps = NativeStackScreenProps<
  TransporterStackParamList,
  'TransporterMyBids'
>;

const BID_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'expired', label: 'Expired' },
  { key: 'withdrawn', label: 'Withdrawn' },
];

const TransporterMyBids: React.FC<BidsProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [bids, setBids] = useState<Bid[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  const [withdrawTarget, setWithdrawTarget] = useState<Bid | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setBids([...snap.bids].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setLoads(snap.loads);
    } catch (error) {
      console.error('Error loading bids:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const visibleBids = useMemo(
    () =>
      statusFilter === 'all'
        ? bids
        : bids.filter(
            b =>
              deriveBidStatus(b, loads.find(l => l.id === b.loadId)) ===
              statusFilter
          ),
    [bids, loads, statusFilter]
  );

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="My Bids" />
        <LoadingState message="Loading quotations…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="My Bids"
        subtitle={`${bids.filter(b => b.status === 'pending').length} awaiting response`}
        rightAction={
          <TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}>
            <Text style={[styles.doneText, { color: colors.primary }]}>Done</Text>
          </TouchableOpacity>
        }
      />

      {bids.length > 0 && (
        <ChipGroup
          options={BID_FILTERS}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      )}

      {bids.length === 0 ? (
        <EmptyState
          icon="note"
          title="No bids placed yet"
          message="Browse the Live Loads board and submit your first quotation."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {visibleBids.map(bid => {
            const load = loads.find(l => l.id === bid.loadId);
            return (
              <TouchableOpacity
                key={bid.id}
                style={[
                  styles.bidCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  deriveBidStatus(bid, load) === 'accepted' && {
                    borderColor: colors.accent,
                    borderWidth: 1.5,
                    backgroundColor: `${colors.accent}0D`,
                  },
                ]}
                onPress={() =>
                  navigation.navigate('TransporterBidDetails', { bidId: bid.id })
                }
                activeOpacity={0.85}
              >
                <View style={styles.bidTopRow}>
                  <View style={styles.flex1}>
                    <Text style={[styles.bidRoute, { color: colors.text }]} numberOfLines={1}>
                      {load ? `${load.from} → ${load.to}` : `Load ${bid.loadId}`}
                    </Text>
                    <Text style={[styles.bidMeta, { color: colors.textSecondary }]}>
                      {bid.id} · {timeAgo(new Date(bid.createdAt))}
                      {load ? ` · ${load.category}` : ''}
                    </Text>
                  </View>
                  <StatusBadge status={deriveBidStatus(bid, load)} />
                </View>

                <Text style={[styles.bidAmount, { color: colors.secondary }]}>
                  {formatMoney(bid.amount)}
                </Text>

                {!!bid.message && (
                  <Text style={[styles.bidMessage, { color: colors.textSecondary }]}>
                    “{bid.message}”
                  </Text>
                )}

                {bid.status === 'pending' && (
                  <TouchableOpacity
                    style={[styles.withdrawBtn, { borderColor: colors.error }]}
                    onPress={() => setWithdrawTarget(bid)}
                  >
                    <Icon name="close" size={14} color={colors.error} />
                    <Text style={[styles.withdrawText, { color: colors.error }]}>
                      Withdraw Bid
                    </Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
          {visibleBids.length === 0 && (
            <Text style={[styles.noMatch, { color: colors.textMuted }]}>
              No {statusFilter} bids right now.
            </Text>
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      <ConfirmModal
        visible={withdrawTarget !== null}
        title="Withdraw this bid?"
        message={
          withdrawTarget
            ? `Your ${formatMoney(withdrawTarget.amount)} quotation on Load ${withdrawTarget.loadId} will be withdrawn.`
            : ''
        }
        confirmText="Withdraw"
        onCancel={() => setWithdrawTarget(null)}
        onConfirm={async () => {
          const bid = withdrawTarget;
          setWithdrawTarget(null);
          if (!bid) return;
          try {
            await withdrawBid(bid.id);
            await load();
          } catch (error) {
            console.error('Failed to withdraw bid:', error);
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  doneText: {
    fontSize: 14,
    fontWeight: '700',
  },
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
  bidRoute: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  bidMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  bidAmount: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 8,
  },
  bidMessage: {
    fontSize: 12.5,
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 17,
  },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 9,
    paddingVertical: 9,
    marginTop: 12,
  },
  withdrawText: {
    fontSize: 13,
    fontWeight: '700',
  },
  noMatch: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
  },
});

export default TransporterMyBids;



