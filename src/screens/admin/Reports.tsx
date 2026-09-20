import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Share,
  Modal,
  FlatList,
} from 'react-native';
import { useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import {
  Order,
  Trip,
  Invoice,
  Expense,
  Load,
  Payment,
  Customer,
  Driver,
  Transporter,
  Vehicle,
} from '../../types/data';
import { AdminStackParamList } from '../../types/navigation';

type ReportRoute = RouteProp<AdminStackParamList, 'Reports'>;

type PeriodKey = 'today' | 'week' | 'month' | 'custom';

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'custom', label: 'Custom' },
];

const REPORTS: { key: string; label: string; icon: string }[] = [
  { key: 'revenue', label: 'Revenue', icon: 'earnings' },
  { key: 'expenses', label: 'Expenses', icon: 'expenses' },
  { key: 'profit', label: 'Profit / Loss', icon: 'trending-up' },
  { key: 'customers', label: 'Customers', icon: 'customers' },
  { key: 'transporters', label: 'Transporters', icon: 'transporter' },
  { key: 'drivers', label: 'Drivers', icon: 'driver' },
  { key: 'fleet', label: 'Fleet Utilization', icon: 'vehicle' },
  { key: 'loads', label: 'Loads', icon: 'loads' },
  { key: 'orders', label: 'Orders', icon: 'orders' },
  { key: 'trips', label: 'Trips', icon: 'trips' },
  { key: 'payments', label: 'Payments', icon: 'wallet' },
  { key: 'cancellations', label: 'Cancellations', icon: 'close-circle' },
];

function periodRange(period: PeriodKey, customStart: string, customEnd: string): [string, string] {
  const now = new Date();
  if (period === 'custom') return [customStart || '1970-01-01', customEnd || '2999-12-31'];
  const end = now.toISOString().slice(0, 10);
  if (period === 'today') return [end, end];
  const startDate = new Date(now);
  if (period === 'week') startDate.setDate(startDate.getDate() - 7);
  if (period === 'month') startDate.setMonth(startDate.getMonth() - 1);
  return [startDate.toISOString().slice(0, 10), end];
}

const Reports: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<ReportRoute>();
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [report, setReport] = useState(route.params?.report ?? 'revenue');
  const [orders, setOrders] = useState<Order[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loads, setLoads] = useState<Load[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [customModal, setCustomModal] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, t, inv, e, l, p, c, dr, tp, v] = await Promise.all([
        dataRepository.getOrders(),
        dataRepository.getTrips(),
        dataRepository.getInvoices(),
        dataRepository.getExpenses(),
        dataRepository.getLoads(),
        dataRepository.getPayments(),
        dataRepository.getCustomers(),
        dataRepository.getDrivers(),
        dataRepository.getTransporters(),
        dataRepository.getVehicles(),
      ]);
      setOrders(o); setTrips(t); setInvoices(inv); setExpenses(e); setLoads(l);
      setPayments(p); setCustomers(c); setDrivers(dr); setTransporters(tp); setVehicles(v);
    } catch (err) {
      console.error('Error loading reports:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const [start, end] = periodRange(period, customStart, customEnd);
  const inPeriod = (date: string | undefined) =>
    !!date && date.slice(0, 10) >= start && date.slice(0, 10) <= end;

  const revenueFromPayments = payments
    .filter((p) => inPeriod(p.date) && p.status === 'paid' && (p.payeeType ?? 'customer') === 'customer')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const periodExpenses = expenses.filter((e) => inPeriod(e.date)).reduce((s, e) => s + Number(e.amount || 0), 0);
  const profit = revenueFromPayments - periodExpenses;

  const periodOrders = orders.filter((o) => inPeriod(o.orderDate));
  const periodTrips = trips.filter((t) => inPeriod(t.updatedAt ?? t.startedAt ?? ''));
  const periodLoads = loads.filter((l) => inPeriod((l.pickupDate ?? l.date ?? '').slice(0, 10)));
  const periodPayments = payments.filter((p) => inPeriod(p.date));



  const buildReportText = (key: string, title: string): string => {
    const lines: string[] = [title + ' Report', 'Period: ' + start + ' to ' + end, '----------------------------'];
    const mkRow = (label: string, value: string | number) => lines.push(label + ': ' + value);
    switch (key) {
      case 'revenue':
        mkRow('Completed order value', 'Rs. ' + revenueFromPayments.toLocaleString());
        mkRow('Cash received', 'Rs. ' + revenueFromPayments.toLocaleString());
        mkRow('Outstanding invoices', invoices.filter((i) => i.status === 'pending' || i.status === 'overdue').length);
        break;
      case 'expenses':
        lines.push('Expense breakdown:');
        const byCat = new Map<string, number>();
        expenses.filter((e) => inPeriod(e.date)).forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount || 0)));
        byCat.forEach((total, cat) => mkRow('  ' + cat, 'Rs. ' + total.toLocaleString()));
        mkRow('Total expenses', 'Rs. ' + periodExpenses.toLocaleString());
        break;
      case 'profit':
        mkRow('Revenue', 'Rs. ' + revenueFromPayments.toLocaleString());
        mkRow('Expenses', 'Rs. ' + periodExpenses.toLocaleString());
        mkRow('Net profit', 'Rs. ' + profit.toLocaleString());
        break;
      case 'customers':
        mkRow('Total customers', customers.length);
        mkRow('Active customers', customers.filter((c) => c.status === 'active').length);
        break;
      case 'transporters':
        mkRow('Total transporters', transporters.length);
        mkRow('Active transporters', transporters.filter((t) => t.status === 'active').length);
        break;
      case 'drivers':
        mkRow('Total drivers', drivers.length);
        mkRow('Available drivers', drivers.filter((d) => d.status === 'available').length);
        mkRow('Active drivers', drivers.filter((d) => d.status === 'active').length);
        break;
      case 'fleet':
        mkRow('Total vehicles', vehicles.length);
        mkRow('Available vehicles', vehicles.filter((v) => v.status === 'available').length);
        mkRow('In maintenance', vehicles.filter((v) => v.status === 'maintenance').length);
        mkRow('Trips in period', periodTrips.length);
        break;
      case 'loads':
        mkRow('Total loads in period', periodLoads.length);
        mkRow('Available loads', periodLoads.filter((l) => l.status === 'Available').length);
        mkRow('Assigned loads', periodLoads.filter((l) => l.status === 'Assigned').length);
        break;
      case 'orders':
        mkRow('Total orders in period', periodOrders.length);
        mkRow('Completed', periodOrders.filter((o) => o.status === 'completed').length);
        mkRow('Cancelled', periodOrders.filter((o) => o.status === 'cancelled').length);
        mkRow('In transit', periodOrders.filter((o) => o.status === 'in-transit').length);
        break;
      case 'trips':
        mkRow('Total trips in period', periodTrips.length);
        mkRow('Completed trips', periodTrips.filter((t) => t.status === 'completed').length);
        mkRow('In transit', periodTrips.filter((t) => t.status === 'in-transit').length);
        break;
      case 'payments':
        mkRow('Total payments in period', periodPayments.length);
        mkRow('Paid', periodPayments.filter((p) => p.status === 'paid').length);
        mkRow('Pending', periodPayments.filter((p) => p.status === 'pending').length);
        mkRow('Total value', 'Rs. ' + periodPayments.reduce((s, p) => s + Number(p.amount || 0), 0).toLocaleString());
        break;
      case 'cancellations':
        mkRow('Cancelled orders', periodOrders.filter((o) => o.status === 'cancelled').length);
        mkRow('Cancelled trips', periodTrips.filter((t) => t.status === 'cancelled').length);
        break;
      default:
        break;
    }
    lines.push('----------------------------');
    lines.push('Generated at ' + new Date().toLocaleString());
    return lines.join('\n');
  };

  const exportReport = async (key: string, label: string) => {
    const text = buildReportText(key, label);
    try {
      await Share.share({ message: text, title: label + ' — NFGT Transport' });
    } catch (err) {
      console.error('Share failed:', err);
      Alert.alert('Export Failed', 'Sharing is not available on this device.');
    }
  };

  const reportItems = (): { label: string; value: string; status?: string }[] => {
    switch (report) {
      case 'orders':
        return periodOrders.map((o) => ({ label: o.id, value: o.customer + ' · ' + o.pickup + ' to ' + o.delivery }));
      case 'trips':
        return periodTrips.map((t) => ({ label: t.id, value: t.customer + ' · ' + t.pickup + ' to ' + t.delivery, status: t.status }));
      case 'payments':
        return periodPayments.map((p) => ({ label: p.id, value: p.customer + ' · Rs. ' + Number(p.amount).toLocaleString(), status: p.status }));
      case 'expenses':
        return expenses.filter((e) => inPeriod(e.date)).map((e) => ({ label: e.id, value: e.category + ' · Rs. ' + Number(e.amount).toLocaleString(), status: e.status }));
      case 'invoices':
        return invoices.filter((i) => inPeriod(i.createdAt)).map((i) => ({ label: i.id, value: i.customerName + ' · Rs. ' + Number(i.amount).toLocaleString(), status: i.status }));
      case 'customers':
        return customers.map((c) => ({ label: c.id, value: c.name + ' · ' + (c.address || '—'), status: c.status }));
      case 'transporters':
        return transporters.map((t) => ({ label: t.id, value: t.name + ' · ' + t.city, status: t.status }));
      case 'drivers':
        return drivers.map((d) => ({ label: d.id, value: d.name + ' · ' + d.license, status: d.status }));
      default:
        return [];
    }
  };



  const items = reportItems();
  const activeReport = REPORTS.find((r) => r.key === report);

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Generating reports..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Period picker */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p.key}
              style={[styles.periodChip, { borderColor: colors.border }, period === p.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setPeriod(p.key)}
            >
              <Text style={[styles.periodChipText, { color: period === p.key ? '#FFFFFF' : colors.text }]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {period === 'custom' && (
          <View style={styles.customRow}>
            <TouchableOpacity style={[styles.customBtn, { borderColor: colors.border }]} onPress={() => setCustomModal(true)}>
              <Text style={[styles.customBtnText, { color: colors.text }]}>
                {customStart && customEnd ? customStart + ' to ' + customEnd : 'Pick date range'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        <Text style={[styles.rangeText, { color: colors.textMuted }]}>
          {start} to {end}
        </Text>

        {/* Summary cards */}
        <View style={styles.statsRow}>
          <StatCard iconName="earnings" label="Revenue" value={"Rs. " + revenueFromPayments.toLocaleString()} color={colors.success} />
          <StatCard iconName="expenses" label="Expenses" value={"Rs. " + periodExpenses.toLocaleString()} color={colors.error} />
        </View>
        <View style={styles.statsRow}>
          <StatCard iconName="trending-up" label="Profit" value={"Rs. " + profit.toLocaleString()} color={profit >= 0 ? colors.secondary : colors.error} />
          <StatCard iconName="orders" label="Orders" value={periodOrders.length} color={colors.info} />
        </View>

        {/* Report type picker */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Report</Text>
        <View style={styles.reportGrid}>
          {REPORTS.map((r) => (
            <TouchableOpacity
              key={r.key}
              style={[
                styles.reportCell,
                { backgroundColor: report === r.key ? colors.primary : colors.surface, borderColor: report === r.key ? colors.primary : colors.border },
              ]}
              onPress={() => setReport(r.key)}
            >
              <Icon name={r.icon as never} size={22} color={report === r.key ? '#FFFFFF' : colors.primary} />
              <Text style={[styles.reportCellText, { color: report === r.key ? '#FFFFFF' : colors.text }]} numberOfLines={2}>
                {r.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Export button */}
        <View style={styles.exportRow}>
          <PrimaryButton
            title="Export / Share"
            icon="download"
            onPress={() => exportReport(report, activeReport ? activeReport.label : report)}
            style={styles.exportBtn}
          />
        </View>

        {/* Detail list */}
        {items.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {activeReport ? activeReport.label : report} Detail
            </Text>
            <FlatList
              data={items}
              keyExtractor={(item, index) => item.label + index}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={styles.detailRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailLabel, { color: colors.text }]}>{item.label}</Text>
                    <Text style={[styles.detailSub, { color: colors.textSecondary }]}>{item.value}</Text>
                  </View>
                  {item.status ? <StatusBadge status={item.status} /> : null}
                </View>
              )}
            />
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {activeReport ? activeReport.label : report} Report
            </Text>
            <Text style={[styles.emptyLine, { color: colors.textMuted }]}>
              {activeReport ? 'No records in this period for ' + activeReport.label + '.' : 'Select a report to view details.'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Custom date modal */}
      <Modal visible={customModal} transparent animationType="slide" onRequestClose={() => setCustomModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Custom Date Range</Text>
            <FormInput label="Start Date (YYYY-MM-DD)" value={customStart} onChangeText={setCustomStart} placeholder="e.g. 2026-08-01" />
            <FormInput label="End Date (YYYY-MM-DD)" value={customEnd} onChangeText={setCustomEnd} placeholder="e.g. 2026-08-31" />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.background, flex: 1 }]} onPress={() => setCustomModal(false)}>
                <Text style={[styles.modalCloseText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalCloseBtn, { backgroundColor: colors.primary, flex: 1 }]} onPress={() => setCustomModal(false)}>
                <Text style={styles.modalCloseTextWhite}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  periodRow: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  periodChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  periodChipText: { fontSize: 13, fontWeight: '600' },
  customRow: { paddingHorizontal: 16, marginBottom: 4 },
  customBtn: { padding: 12, borderRadius: 8, borderWidth: 1 },
  customBtnText: { fontSize: 14 },
  rangeText: { fontSize: 12, textAlign: 'center', marginVertical: 4, color: '#9A8A7E' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12, marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginLeft: 16, marginTop: 16, marginBottom: 8 },
  reportGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8, justifyContent: 'center' },
  reportCell: { width: 140, alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1, gap: 6 },
  reportCellText: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  exportRow: { paddingHorizontal: 16, marginVertical: 8 },
  exportBtn: { flex: 1 },
  card: { marginHorizontal: 16, marginVertical: 8, padding: 16, borderRadius: 14, borderWidth: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E0DCD5' },
  detailLabel: { fontSize: 13, fontWeight: '600' },
  detailSub: { fontSize: 11, marginTop: 2 },
  emptyLine: { fontSize: 13, lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 14 },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCloseBtn: { padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 4 },
  modalCloseText: { fontSize: 14, fontWeight: '600' },
  modalCloseTextWhite: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

export default Reports;
