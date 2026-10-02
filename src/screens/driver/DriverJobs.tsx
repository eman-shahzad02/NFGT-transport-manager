import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverStackParamList } from '../../types/navigation';
import { Order } from '../../types/data';
import { dataRepository } from '../../services/dataRepository';
import {
  acceptJob,
  bucketJobs,
  effectiveWorkflowStatus,
  loadOpenJobPool,
  rejectJob,
} from '../../services/driverService';
import { networkService } from '../../services/network';
import OfflineBanner from '../../components/ui/OfflineBanner';
import Icon from '../../components/Icon';
import DataCard from '../../components/ui/DataCard';
import StatusBadge from '../../components/ui/StatusBadge';
import { EDDBadge } from '../../components/ui/EddBadge';
import { calculateEDD, formatVariance } from '../../utils/eta';
import SearchBar from '../../components/ui/SearchBar';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PrimaryButton from '../../components/ui/PrimaryButton';
import {
  ChipGroup,
  DriverScreenHeader,
  formatMoney,
} from './driverWidgets';
import { useBackNavigation } from '../../hooks/useBackNavigation';

type JobsProps = NativeStackScreenProps<DriverStackParamList, 'DriverJobs'>;

const VIEW_OPTIONS = [
  { key: 'mine', label: 'My Assignments' },
  { key: 'open', label: 'Open Board' },
] as const;

const DriverJobs: React.FC<JobsProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'mine' | 'open'>('mine');
  const [query, setQuery] = useState('');
  const [mineOrders, setMineOrders] = useState<Order[]>([]);
  const [openOrders, setOpenOrders] = useState<Order[]>([]);
  const [vehicleNumber, setVehicleNumber] = useState<string | undefined>();
  const [rejectTarget, setRejectTarget] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const goBack = useBackNavigation(() =>
    navigation.navigate('DriverTabs', { screen: 'DriverHome' })
  );

  useEffect(() => {
    const unsubscribe = networkService.subscribe(setOffline);
    return () => {
      unsubscribe();
    };
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    setLoadError(false);
    try {
      const snapshotOrders = await dataRepository.getOrders();
      const mine = snapshotOrders.filter(
        o => o.driverName === user.name && o.jobState !== 'rejected'
      );
      // Completed/cancelled history stays visible under a dedicated section.
      setMineOrders(mine);
      setOpenOrders(await loadOpenJobPool());
      const vehicles = await dataRepository.getVehicles();
      setVehicleNumber(vehicles.find(v => v.driver === user.name)?.number);
    } catch (error) {
      console.error('Error loading jobs:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const matchesQuery = (o: Order): boolean => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      o.id.toLowerCase().includes(q) ||
      o.customer.toLowerCase().includes(q) ||
      o.pickup.toLowerCase().includes(q) ||
      o.delivery.toLowerCase().includes(q) ||
      o.cargo.toLowerCase().includes(q)
    );
  };

  const handleAccept = async (order: Order) => {
    if (!user) return;
    setBusyId(order.id);
    try {
      await acceptJob(order, user, vehicleNumber);
      await load();
    } catch (error) {
      console.error('Failed to accept job:', error);
      Alert.alert(
        'Could not accept job',
        'The job could not be accepted right now. Check your connection and try again.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setRejectTarget(null);
    try {
      await rejectJob(rejectTarget);
      await load();
    } catch (error) {
      console.error('Failed to reject job:', error);
      Alert.alert(
        'Could not reject job',
        'The job could not be rejected right now. Check your connection and try again.'
      );
    } finally {
      setBusyId(null);
    }
  };


  const renderJobCard = (order: Order, mode: 'pending' | 'active' | 'open') => {
    const busy = busyId === order.id;
    const edd = calculateEDD(order);
    return (
      <DataCard
        key={order.id}
        title={`${order.id} · ${order.customer}`}
        subtitle={`${order.pickup} → ${order.delivery}`}
        rightAction={<StatusBadge status={effectiveWorkflowStatus(order)} />}
      >
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Cargo:</Text>
          <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>
            {order.cargo} · {order.quantity}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Amount:</Text>
          <Text style={[styles.detailValue, { color: colors.primary }]}>
            {formatMoney(order.amount)}
          </Text>
        </View>
        {edd.target && (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>EDD:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{edd.display}</Text>
            {edd.status !== 'Scheduled' && (
              <EDDBadge status={edd.status} detail={formatVariance(edd.varianceMinutes)} />
            )}
          </View>
        )}
        {!!order.vehicleNumber && (
          <View style={styles.detailRow}>
            <Icon name="vehicle" size={14} color={colors.textSecondary} />
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}> Vehicle:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{order.vehicleNumber}</Text>
          </View>
        )}

        {mode === 'pending' && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.rejectBtn, { borderColor: colors.error }]}
              disabled={busy}
              onPress={() => setRejectTarget(order)}
              accessibilityRole="button"
              accessibilityLabel={`Reject job ${order.id}`}
            >
              <Icon name="close" size={16} color={colors.error} />
              <Text style={[styles.rejectBtnText, { color: colors.error }]}>Reject</Text>
            </TouchableOpacity>
            <PrimaryButton
              title={busy ? 'Accepting…' : 'Accept Job'}
              onPress={() => handleAccept(order)}
              disabled={busy}
              style={styles.acceptBtn}
            />
          </View>
        )}

        {mode === 'open' && (
          <View style={styles.claimRow}>
            <Text style={[styles.claimNote, { color: colors.textSecondary }]}>
              Unassigned job from operations
            </Text>
            <TouchableOpacity
              style={[styles.claimBtn, { backgroundColor: colors.accent }]}
              disabled={busy}
              onPress={() => handleAccept(order)}
              accessibilityRole="button"
              accessibilityLabel={`Claim job ${order.id}`}
            >
              <Icon name="check" size={15} color="#FFFFFF" />
              <Text style={styles.claimBtnText}>
                {busy ? 'Claiming…' : 'Claim'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </DataCard>
    );
  };


  const buckets = bucketJobs(mineOrders);
  const pending = buckets.pending.filter(matchesQuery);
  const active = buckets.active.filter(matchesQuery);
  const completed = buckets.completed.filter(matchesQuery);
  const open = openOrders.filter(matchesQuery);

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Jobs"
        subtitle="Assignments & open board"
        showBackButton
        onBackPress={goBack}
      />
      <ChipGroup
        options={VIEW_OPTIONS}
        value={view}
        onChange={key => setView(key as 'mine' | 'open')}
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        placeholder="Search jobs, routes, cargo…"
      />

      {offline && !loading && <OfflineBanner />}

      {loading ? (
        <LoadingState message="Loading jobs…" />
      ) : loadError ? (
        <EmptyState
          icon="warning"
          title="Couldn't load jobs"
          message="Check your connection and try again."
          action={
            <PrimaryButton
              title="Retry"
              onPress={() => {
                setLoading(true);
                load();
              }}
            />
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {view === 'mine' ? (
            <>
              {pending.length > 0 && (
                <>
                  <Text style={[styles.sectionNote, { color: colors.warning }]}>
                    Awaiting your response ({pending.length})
                  </Text>
                  {pending.map(o => renderJobCard(o, 'pending'))}
                </>
              )}

              {active.length > 0 && (
                <>
                  <Text style={[styles.sectionNote, { color: colors.textSecondary }]}>
                    Active assignments ({active.length})
                  </Text>
                  {active.map(o => renderJobCard(o, 'active'))}
                </>
              )}

              {completed.length > 0 && (
                <>
                  <Text style={[styles.sectionNote, { color: colors.textSecondary }]}>
                    Completed ({completed.length})
                  </Text>
                  {completed.map(o => renderJobCard(o, 'active'))}
                </>
              )}

              {pending.length === 0 &&
                active.length === 0 &&
                completed.length === 0 && (
                  <EmptyState
                    icon="loads"
                    title="No assignments yet"
                    message="Jobs assigned to you by operations will appear here. Check the Open Board for unclaimed work."
                  />
                )}
            </>
          ) : open.length > 0 ? (
            <>
              <Text style={[styles.sectionNote, { color: colors.textSecondary }]}>
                Unassigned orders you can claim ({open.length})
              </Text>
              {open.map(o => renderJobCard(o, 'open'))}
            </>
          ) : (
            <EmptyState
              icon="loads"
              title="Open board is clear"
              message="Every order currently has a driver assigned. New unassigned orders will show up here."
            />
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      <ConfirmModal
        visible={rejectTarget !== null}
        title="Reject this job?"
        message={
          rejectTarget
            ? `${rejectTarget.id} (${rejectTarget.pickup} → ${rejectTarget.delivery}) will be flagged as rejected and returned to operations.`
            : ''
        }
        confirmText="Reject Job"
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleReject}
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
  },
  sectionNote: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailLabel: {
    fontSize: 12.5,
    flexShrink: 0,
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 50,
  },
  rejectBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  acceptBtn: {
    flex: 1,
  },
  claimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
  },
  claimNote: {
    flex: 1,
    fontSize: 12,
    fontStyle: 'italic',
  },
  claimBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default DriverJobs;



