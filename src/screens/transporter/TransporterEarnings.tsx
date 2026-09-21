import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Share } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import {
  buildLedger,
  computeStats,
  filterByRange,
  loadTransporterSnapshot,
  LedgerEntry,
  RangeKey,
  sumEarnings,
  TransporterSnapshot,
} from '../../services/transporterService';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { ChipGroup, formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

const VIEW_TABS = [
  { key: 'ledger', label: 'Ledger' },
  { key: 'transactions', label: 'Orders' },
];

const RANGE_TABS: { key: RangeKey; label: string }[] = [
  { key: 'month', label: 'Current Month' },
  { key: 'week', label: 'Last 7 Days' },
  { key: 'lastmonth', label: 'Last Month' },
  { key: 'all', label: 'All Time' },
];

const TransporterEarnings: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<TransporterStackParamList>>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeKey>('month');
  const [view, setView] = useState('ledger');
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [snapshot, setSnapshot] = useState<TransporterSnapshot | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      setSnapshot(snap);
      setLedger(buildLedger(snap.orders, snap.trips));
    } catch (error) {
      console.error('Error loading earnings:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => filterByRange(ledger, range), [ledger, range]);
  const total = sumEarnings(filtered);
  const count = filtered.length;
  const avg = count > 0 ? Math.round(total / count) : 0;

  const shareReport = async () => {
    try {
      await Share.share({
        message: `NFGT Fleet Financial Report\nPeriod: ${RANGE_TABS.find(r => r.key === range)?.label ?? range}\nTrips: ${count}\nTotal: ${formatMoney(total)}\nAverage per trip: ${formatMoney(avg)}`,
      });
    } catch (error) {
      console.error('Error sharing report:', error);
    }
  };

  const dateOf = (e: LedgerEntry) => (e.at ? e.at.toISOString().slice(0, 10) : '—');

  const stats = useMemo(
    () => (snapshot ? computeStats(snapshot) : null),
    [snapshot]
  );

  /** Real completed-trip earnings for the compact period strip. */
  const periodTotals = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today = ledger.filter(
      e => e.at !== null && e.at.getTime() >= startOfToday.getTime()
    );
    return {
      today: sumEarnings(today),
      week: sumEarnings(filterByRange(ledger, 'week')),
      month: sumEarnings(filterByRange(ledger, 'month')),
    };
  }, [ledger]);

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <TransporterScreenHeader title="Financial Reports" subtitle="Earnings ledger" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[styles.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />
        <LoadingState message="Loading financials…" />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader
        title="Financial Reports"
        subtitle={`${RANGE_TABS.find(r => r.key === range)?.label ?? ''} · ${count} trip${count === 1 ? '' : 's'}`}
        rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[styles.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>}
      />

      {/* Period strip — real completed-trip earnings */}
      <View style={styles.periodRow}>
        <View
          style={[
            styles.periodCell,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.periodValue, { color: colors.text }]}>
            {formatMoney(periodTotals.today)}
          </Text>
          <Text style={[styles.periodLabel, { color: colors.textMuted }]}>Today</Text>
        </View>
        <View
          style={[
            styles.periodCell,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.periodValue, { color: colors.text }]}>
            {formatMoney(periodTotals.week)}
          </Text>
          <Text style={[styles.periodLabel, { color: colors.textMuted }]}>This Week</Text>
        </View>
        <View style={[styles.periodCell, { backgroundColor: colors.accent }]}>
          <Text style={[styles.periodValue, { color: '#FFFFFF' }]}>
            {formatMoney(periodTotals.month)}
          </Text>
          <Text style={[styles.periodLabel, { color: 'rgba(255,255,255,0.85)' }]}>
            This Month
          </Text>
        </View>
      </View>

      <ChipGroup options={RANGE_TABS} value={range} onChange={key => setRange(key as RangeKey)} />
      <ChipGroup options={VIEW_TABS} value={view} onChange={setView} />

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.summaryLabel}>Payment Received</Text>
          <Text style={styles.summaryValue}>{formatMoney(total)}</Text>
        </View>
        <View style={[styles.summaryMini, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Text style={[styles.summaryMiniValue, { color: colors.text }]}>{formatMoney(stats?.pendingTotal ?? 0)}</Text>
          <Text style={[styles.summaryMiniLabel, { color: colors.textSecondary }]}>Payment Pending</Text>
        </View>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity style={[styles.actionBtn, { borderColor: colors.primary }]} onPress={shareReport}>
          <Icon name="download" size={16} color={colors.primary} />
          <Text style={[styles.actionBtnText, { color: colors.primary }]}>Download Statement</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { borderColor: colors.border }]} onPress={shareReport}>
          <Icon name="share" size={16} color={colors.text} />
          <Text style={[styles.actionBtnText, { color: colors.text }]}>Share Report</Text>
        </TouchableOpacity>
      </View>

      {filtered.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <EmptyState icon="earnings" title="No earnings in this period" message="Completed trips generate ledger entries here. Try a wider date range or All Time." />
        </ScrollView>
      ) : view === 'ledger' ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {filtered.map(entry => (
            <View key={entry.key} style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.rowMain}>
                <Text style={[styles.rowRoute, { color: colors.text }]} numberOfLines={1}>{entry.title}</Text>
                <Text style={[styles.rowMeta, { color: colors.textSecondary }]}>{entry.subtitle} · {dateOf(entry)}</Text>
                <View style={styles.badgeWrap}>
                  <StatusBadge status={entry.order?.paymentStatus ?? 'pending'} />
                </View>
              </View>
              <Text style={[styles.rowAmount, { color: colors.secondary }]}>{formatMoney(entry.amount)}</Text>
            </View>
          ))}
          <Text style={[styles.note, { color: colors.textMuted }]}>
                        Earnings are the order value net of the driver's share.
          </Text>
          <View style={{ height: 24 }} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {filtered.map(entry => (
            <View key={entry.key} style={[styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.orderRow}>
                <Icon name="orders" size={18} color={colors.primary} />
                <View style={styles.rowMain}>
                  <Text style={[styles.rowRoute, { color: colors.text }]} numberOfLines={1}>
                    {entry.order?.id ?? entry.trip.id}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textSecondary }]}>
                    {entry.trip.pickup} → {entry.trip.delivery} · {dateOf(entry)}
                  </Text>
                </View>
              </View>
                            <View style={styles.orderFooter}>
                <View style={styles.paymentLine}>
                  <Text style={[styles.paymentLabel, { color: colors.textSecondary }]}>Payment:</Text>
                  <StatusBadge status={entry.order?.paymentStatus ?? 'pending'} />
                </View>
                <Text style={[styles.rowAmount, { color: colors.secondary }]}>{formatMoney(entry.amount)}</Text>
              </View>
            </View>
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </View>
  );
};

export default TransporterEarnings;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  doneText: { fontSize: 14, fontWeight: '700' },
  scroll: {
    padding: 16,
    paddingBottom: 24,
    ...SCREEN_WIDTH,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
  },
  periodCell: {
    flex: 1,
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
  periodValue: { fontSize: 14.5, fontWeight: '800' },
  periodLabel: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  summaryMain: { flex: 1, alignItems: 'flex-start' },
  summaryValue: { fontSize: 22, fontWeight: '800' },
  summaryLabel: { fontSize: 12, marginTop: 2, opacity: 0.7 },
  summaryMini: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  summaryMiniValue: { fontSize: 15, fontWeight: '800' },
  summaryMiniLabel: { fontSize: 10.5, marginTop: 2 },
  note: { fontSize: 11.5, textAlign: 'center', marginTop: 16, marginHorizontal: 16 },
  rowCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  rowMain: { flex: 1 },
  rowRoute: { fontSize: 15, fontWeight: '700' },
  rowMeta: { fontSize: 12, marginTop: 2 },
  rowAmount: { fontSize: 16, fontWeight: '800', minWidth: 80, textAlign: 'right' },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  badgeWrap: { marginTop: 6, alignSelf: 'flex-start' },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  orderFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  paymentLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  paymentLabel: { fontSize: 12.5 },
  footerNote: { fontSize: 10, textAlign: 'center', marginTop: 20, opacity: 0.6 },
});

