import React, { useCallback, useMemo, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { DriverTabParamList } from '../../types/navigation';
import {
  buildEarningsLedger,
  DRIVER_EARNINGS_SHARE,
  EARNINGS_RANGE_LABELS,
  EarningsRange,
  filterEntriesByRange,
  loadDriverSnapshot,
  sumEarnings,
} from '../../services/driverService';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { ChipGroup, DriverScreenHeader } from './driverWidgets';

type EarningsProps = BottomTabScreenProps<DriverTabParamList, 'DriverEarnings'>;

const RANGE_OPTIONS = (Object.keys(EARNINGS_RANGE_LABELS) as EarningsRange[]).map(
  key => ({ key, label: EARNINGS_RANGE_LABELS[key] })
);

const DriverEarnings: React.FC<EarningsProps> = () => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<EarningsRange>('week');
  const [ledger, setLedger] = useState<ReturnType<typeof buildEarningsLedger>>([]);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snapshot = await loadDriverSnapshot(user);
      setLedger(buildEarningsLedger(snapshot.trips, snapshot.orders));
    } catch (error) {
      console.error('Error loading earnings:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = useMemo(
    () => filterEntriesByRange(ledger, range),
    [ledger, range]
  );

  const total = sumEarnings(filtered);
  const tripCount = filtered.length;
  const avg = tripCount > 0 ? Math.round(total / tripCount) : 0;
  const totalDistance = filtered.reduce(
    (sum, e) => sum + (e.trip.distanceKm ?? 0),
    0
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <DriverScreenHeader
        title="Earnings"
        subtitle={`Your ${DRIVER_EARNINGS_SHARE * 100}% share per completed delivery`}
      />
      <ChipGroup
        options={RANGE_OPTIONS}
        value={range}
        onChange={key => setRange(key as EarningsRange)}
      />

      {loading ? (
        <LoadingState message="Loading earnings…" />
      ) : filtered.length === 0 && range !== 'all' ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="earnings"
            title={`No earnings ${EARNINGS_RANGE_LABELS[range].toLowerCase()}`}
            message="Complete a delivery and your trip earnings will appear here. Try a wider filter."
          />
        </ScrollView>
      ) : ledger.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState
            icon="earnings"
            title="No completed trips yet"
            message="Your earnings build up automatically from completed deliveries."
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Summary */}
          <View style={[styles.summaryCard, { backgroundColor: colors.primaryDark }]}>
            <Text style={styles.summaryLabel}>
              {EARNINGS_RANGE_LABELS[range]} earnings
            </Text>
            <Text style={styles.summaryValue}>{formatCurrency(total)}</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Icon name="trips" size={15} color="rgba(255,255,255,0.75)" />
                <Text style={styles.summaryItemText}>{tripCount} trips</Text>
              </View>
              <View style={styles.summaryItem}>
                <Icon name="route" size={15} color="rgba(255,255,255,0.75)" />
                <Text style={styles.summaryItemText}>{totalDistance} km</Text>
              </View>
              <View style={styles.summaryItem}>
                <Icon name="trending-up" size={15} color="rgba(255,255,255,0.75)" />
                <Text style={styles.summaryItemText}>Avg {formatCurrency(avg)}</Text>
              </View>
            </View>
          </View>

          {/* Ledger */}
          <Text style={[styles.ledgerTitle, { color: colors.text }]}>
            Per-trip breakdown
          </Text>
          {filtered.map(entry => {
            const date = entry.completedAt
              ? entry.completedAt.toISOString().slice(0, 10)
              : (entry.trip.completedAt ?? entry.trip.updatedAt ?? '').slice(0, 10);
            const payment = entry.order?.paymentStatus ?? 'pending';
            return (
              <View
                key={entry.trip.id}
                style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.rowMain}>
                  <Text style={[styles.rowRoute, { color: colors.text }]} numberOfLines={1}>
                    {entry.trip.pickup} → {entry.trip.delivery}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textSecondary }]}>
                    {entry.trip.id} · {entry.order?.customer ?? entry.trip.customer} · {date}
                    {entry.trip.distanceKm != null ? ` · ${entry.trip.distanceKm} km` : ''}
                  </Text>
                  <View style={styles.badgeWrap}>
                    <StatusBadge status={payment === 'paid' ? 'paid' : 'pending'} />
                  </View>
                </View>
                <Text style={[styles.rowAmount, { color: colors.secondary }]}>
                  + {formatCurrency(entry.amount)}
                </Text>
              </View>
            );
          })}

          <Text style={[styles.shareNote, { color: colors.textMuted }]}>
            Earnings are recorded at delivery time as{' '}
            {DRIVER_EARNINGS_SHARE * 100}% of the order value.
          </Text>
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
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
  summaryCard: {
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 16,
    marginTop: 6,
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 14,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryItemText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  ledgerTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  rowMain: {
    flex: 1,
  },
  rowRoute: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  badgeWrap: {
    marginTop: 6,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  shareNote: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
    marginHorizontal: 24,
    fontStyle: 'italic',
  },
});

export default DriverEarnings;


