import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { TransporterStackParamList } from '../../types/navigation';
import { loadTransporterSnapshot, summarizePayments, TransporterPaymentRow } from '../../services/transporterService';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/ui/StatusBadge';
import { ChipGroup, formatMoney } from '../driver/driverWidgets';
import { SCREEN_WIDTH, TransporterScreenHeader } from './transporterWidgets';

type Props = NativeStackScreenProps<TransporterStackParamList, 'TransporterPayments'>;

const FILTERS = [
  { key: 'all', label: 'All' }, { key: 'pending', label: 'Pending' }, { key: 'paid', label: 'Paid' }, { key: 'overdue', label: 'Overdue' },
] as const;

const TransporterPayments: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<TransporterPaymentRow[]>([]);
  const [filter, setFilter] = useState<string>('all');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const snap = await loadTransporterSnapshot(user);
      const { buildTransporterPayments } = await import('../../services/transporterService');
      setRows(buildTransporterPayments(snap.orders, snap.trips));
    } catch (error) { console.error('Error loading payments:', error); }
    finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  const summary = useMemo(() => summarizePayments(rows), [rows]);
  const filtered = useMemo(() => (filter === 'all' ? rows : rows.filter(r => r.status === filter)), [rows, filter]);

  if (loading) {
    return (<View style={[s.flex, { backgroundColor: colors.background }]}><TransporterScreenHeader title="Payments" /><LoadingState message="Loading payments…" /></View>);
  }

  return (
    <View style={[s.flex, { backgroundColor: colors.background }]}>
      <TransporterScreenHeader title="Payments" rightAction={<TouchableOpacity hitSlop={{ top: 8 }} onPress={() => navigation.goBack()}><Text style={[s.doneText, { color: colors.primary }]}>Done</Text></TouchableOpacity>} />

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={[s.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[s.summaryTitle, { color: colors.text }]}>Payment Summary</Text>
          <View style={s.summaryGrid}>
            <View style={s.summaryItem}><Text style={[s.summaryValue, { color: colors.success }]}>{formatMoney(summary.paid)}</Text><Text style={[s.summaryLabel, { color: colors.textSecondary }]}>Paid</Text></View>
            <View style={s.summaryItem}><Text style={[s.summaryValue, { color: colors.warning }]}>{formatMoney(summary.pending)}</Text><Text style={[s.summaryLabel, { color: colors.textSecondary }]}>Pending</Text></View>
            <View style={s.summaryItem}><Text style={[s.summaryValue, { color: colors.info }]}>{formatMoney(summary.processing)}</Text><Text style={[s.summaryLabel, { color: colors.textSecondary }]}>Processing</Text></View>
            <View style={s.summaryItem}><Text style={[s.summaryValue, { color: colors.error }]}>{formatMoney(summary.overdue)}</Text><Text style={[s.summaryLabel, { color: colors.textSecondary }]}>Overdue</Text></View>
          </View>
        </View>

        <ChipGroup options={FILTERS as any} value={filter} onChange={setFilter} />

        {filtered.length === 0 ? (
          <EmptyState icon="wallet" title="No payments" message="Payments appear here as orders progress through delivery." />
        ) : filtered.map(p => (
          <View key={p.id} style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={s.rowTop}>
              <View style={s.rowMain}><Text style={[s.rowTitle, { color: colors.text }]}>{p.title}</Text><Text style={[s.rowMeta, { color: colors.textSecondary }]}>{p.customer} · {p.date}</Text></View>
              <StatusBadge status={p.status} />
            </View>
            <View style={s.rowBottom}>
              <Text style={[s.rowKind, { color: colors.textMuted }]}>{p.kind === 'advance' ? 'Advance' : 'Final Balance'}</Text>
              <Text style={[s.rowAmount, { color: colors.secondary }]}>{formatMoney(p.amount)}</Text>
            </View>
            {p.method && <Text style={[s.rowMethod, { color: colors.textMuted }]}>Via {p.method}{p.receiptNo ? ` · ${p.receiptNo}` : ''}</Text>}
          </View>
        ))}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
};

const s = StyleSheet.create({
  flex: { flex: 1 }, scroll: { paddingBottom: 24, ...SCREEN_WIDTH }, doneText: { fontSize: 14, fontWeight: '700' },
  summaryCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginHorizontal: 16, marginTop: 12 },
  summaryTitle: { fontSize: 13.5, fontWeight: '800', marginBottom: 10 },
  summaryGrid: { flexDirection: 'row', gap: 8 },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryValue: { fontSize: 15, fontWeight: '800' }, summaryLabel: { fontSize: 10.5 },
  row: { borderRadius: 13, borderWidth: 1, padding: 13, marginHorizontal: 16, marginTop: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  rowMain: { flex: 1 },
  rowTitle: { fontSize: 13.5, fontWeight: '700' }, rowMeta: { fontSize: 11, marginTop: 2 },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(128,128,128,0.15)' },
  rowKind: { fontSize: 11, fontWeight: '600' }, rowAmount: { fontSize: 15, fontWeight: '800' }, rowMethod: { fontSize: 10.5, marginTop: 4 },
});

export default TransporterPayments;
