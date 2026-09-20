import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { Payment, Invoice, Expense, LedgerEntry } from '../../types/data';
import { AdminStackParamList, FinanceTab } from '../../types/navigation';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatCard from '../../components/ui/StatCard';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Icon from '../../components/Icon';

type FinanceRoute = RouteProp<AdminStackParamList, 'Finance'>;

const TABS: { key: FinanceTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'customer', label: 'Customer' },
  { key: 'transporter', label: 'Transporter' },
  { key: 'driver', label: 'Driver' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'receipts', label: 'Receipts' },
];

const Finance: React.FC = () => {
  const { colors } = useTheme();
  const route = useRoute<FinanceRoute>();
  const [tab, setTab] = useState<FinanceTab>(route.params?.tab ?? 'overview');
  const [payments, setPayments] = useState<Payment[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, l, i, e] = await Promise.all([
        dataRepository.getPayments(),
        dataRepository.getLedger(),
        dataRepository.getInvoices(),
        dataRepository.getExpenses(),
      ]);
      setPayments(p);
      setLedger(l);
      setInvoices(i);
      setExpenses(e);
    } catch (err) {
      console.error('Error loading finance data:', err);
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

  // --- overview math -------------------------------------------------------
  const received = payments
    .filter((p) => p.status === 'paid' && (p.payeeType ?? 'customer') === 'customer')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const pending = payments
    .filter((p) => p.status === 'pending' && (p.payeeType ?? 'customer') === 'customer')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const balance = ledger.length > 0 ? ledger[ledger.length - 1].balance || 0 : 0;
  const credits = ledger.filter((l) => l.type === 'credit').reduce((s, l) => s + l.amount, 0);
  const debits = ledger.filter((l) => l.type === 'debit').reduce((s, l) => s + l.amount, 0);
  const transporterPaid = payments
    .filter((p) => p.status === 'paid' && p.payeeType === 'transporter')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const driverPaid = payments
    .filter((p) => p.status === 'paid' && p.payeeType === 'driver')
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  const pendingTransporter = payments
    .filter((p) => p.status === 'pending' && p.payeeType === 'transporter')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const pendingDriver = payments
    .filter((p) => p.status === 'pending' && p.payeeType === 'driver')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const outstandingInvoices = invoices
    .filter((i) => i.status === 'pending' || i.status === 'overdue')
    .reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const recent = [...ledger].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);

  /** Render a single payment / ledger row. */
  const PaymentRow: React.FC<{ type: 'credit' | 'debit'; title: string; sub: string; amount: string }> = ({ type, title, sub, amount }) => (
    <View style={[styles.paymentRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.paymentIcon, { backgroundColor: type === 'credit' ? `${colors.success}18` : `${colors.error}18` }]}>
        <Icon name={type === 'credit' ? 'trending-up' : 'trending-down'} size={16} color={type === 'credit' ? colors.success : colors.error} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{sub}</Text>
      </View>
      <Text style={{ color: type === 'credit' ? colors.success : colors.error, fontWeight: '700', fontSize: 14 }}>
        {amount}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <ScreenContainer scrollable={false}>
        <LoadingState message="Loading financial overview..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Tab bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabContent}>
          {TABS.map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabChip, { borderColor: colors.border }, tab === t.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[styles.tabChipText, { color: tab === t.key ? '#FFFFFF' : colors.text }]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {tab === 'overview' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="earnings" label="Received" value={`Rs. ${received.toLocaleString()}`} color={colors.success} />
              <StatCard iconName="time" label="Pending" value={`Rs. ${pending.toLocaleString()}`} color={colors.warning} />
            </View>
            <View style={[styles.balanceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Current Balance</Text>
              <Text style={[styles.balanceValue, { color: colors.primary }]}>Rs. {balance.toLocaleString()}</Text>
            </View>
            <View style={styles.statsRow}>
              <StatCard iconName="trending-up" label="Income" value={`Rs. ${credits.toLocaleString()}`} color={colors.success} />
              <StatCard iconName="trending-down" label="Expenses" value={`Rs. ${debits.toLocaleString()}`} color={colors.error} />
            </View>
            <View style={styles.statsRow}>
              <StatCard iconName="transporter" label="Transporter Paid" value={`Rs. ${transporterPaid.toLocaleString()}`} color={colors.accent} />
              <StatCard iconName="driver" label="Driver Paid" value={`Rs. ${driverPaid.toLocaleString()}`} color={colors.info} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Transactions</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {recent.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>No transactions yet</Text>
              ) : (
                recent.map((entry) => (
                  <PaymentRow
                    key={entry.id}
                    type={entry.type}
                    title={entry.description}
                    sub={`${entry.date} Â· ${entry.reference ?? 'ledger'}`}
                    amount={`${entry.type === 'credit' ? '+' : '-'} Rs. ${entry.amount.toLocaleString()}`}
                  />
                ))
              )}
            </View>
          </>
        )}

        {tab === 'customer' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="earnings" label="Collected" value={`Rs. ${received.toLocaleString()}`} color={colors.success} />
              <StatCard iconName="time" label="Pending" value={`Rs. ${pending.toLocaleString()}`} color={colors.warning} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Customer Payments</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {payments
                .filter((p) => (p.payeeType ?? 'customer') === 'customer')
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((p) => (
                  <View key={p.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{p.customer} Â· {p.orderId ?? p.id}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{p.date}{p.paymentMethod ? ` Â· ${p.paymentMethod}` : ''}{p.receiptNo ? ` Â· ${p.receiptNo}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.text }]}>Rs. {Number(p.amount).toLocaleString()}</Text>
                      <StatusBadge status={p.status} />
                    </View>
                  </View>
                ))}
              {payments.filter((p) => (p.payeeType ?? 'customer') === 'customer').length === 0 && (
                <EmptyState icon="receipt" title="No customer payments" />
              )}
            </View>
          </>
        )}
{tab === 'transporter' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="transporter" label="Paid Out" value={`Rs. ${transporterPaid.toLocaleString()}`} color={colors.accent} />
              <StatCard iconName="time" label="Pending Settlement" value={`Rs. ${pendingTransporter.toLocaleString()}`} color={colors.warning} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Transporter Payments</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {payments
                .filter((p) => p.payeeType === 'transporter')
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((p) => (
                  <View key={p.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{p.payeeName ?? p.customer} Â· {p.orderId ?? p.id}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{p.date}{p.paymentMethod ? ` Â· ${p.paymentMethod}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.text }]}>Rs. {Number(p.amount).toLocaleString()}</Text>
                      <StatusBadge status={p.status} />
                    </View>
                  </View>
                ))}
              {payments.filter((p) => p.payeeType === 'transporter').length === 0 && (
                <EmptyState icon="transporter" title="No transporter payments" message="Transporter settlements appear here." />
              )}
            </View>
          </>
        )}

        {tab === 'driver' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="driver" label="Paid Out" value={`Rs. ${driverPaid.toLocaleString()}`} color={colors.info} />
              <StatCard iconName="time" label="Pending Settlement" value={`Rs. ${pendingDriver.toLocaleString()}`} color={colors.warning} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Driver Payments</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {payments
                .filter((p) => p.payeeType === 'driver')
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((p) => (
                  <View key={p.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{p.payeeName ?? p.customer} Â· {p.orderId ?? p.id}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{p.date}{p.paymentMethod ? ` Â· ${p.paymentMethod}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.text }]}>Rs. {Number(p.amount).toLocaleString()}</Text>
                      <StatusBadge status={p.status} />
                    </View>
                  </View>
                ))}
              {payments.filter((p) => p.payeeType === 'driver').length === 0 && (
                <EmptyState icon="driver" title="No driver payments" message="Driver payouts appear here." />
              )}
            </View>
          </>
        )}
{tab === 'invoices' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="receipt" label="Outstanding" value={`Rs. ${outstandingInvoices.toLocaleString()}`} color={colors.warning} />
              <StatCard iconName="invoice" label="Total Invoices" value={invoices.length} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Invoices</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {invoices
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
                .map((inv) => (
                  <View key={inv.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{inv.id} Â· {inv.customerName}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>Due {inv.dueDate}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.text }]}>Rs. {Number(inv.amount).toLocaleString()}</Text>
                      <StatusBadge status={inv.status} />
                    </View>
                  </View>
                ))}
              {invoices.length === 0 && (
                <EmptyState icon="invoice" title="No invoices" message="Invoices are generated when orders complete." />
              )}
            </View>
          </>
        )}

        {tab === 'expenses' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="expenses" label="Total Expenses" value={`Rs. ${totalExpenses.toLocaleString()}`} color={colors.error} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Expenses</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {expenses
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((ex) => (
                  <View key={ex.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{ex.description}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{ex.date} Â· {ex.category}{ex.recordedByName ? ` Â· ${ex.recordedByName}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.error }]}>Rs. {Number(ex.amount).toLocaleString()}</Text>
                      <StatusBadge status={ex.status} />
                    </View>
                  </View>
                ))}
              {expenses.length === 0 && (
                <EmptyState icon="expenses" title="No expenses" message="Recorded expenses appear here." />
              )}
            </View>
          </>
        )}

        {tab === 'receipts' && (
          <>
            <View style={styles.statsRow}>
              <StatCard iconName="earnings" label="Total Receipts" value={`Rs. ${received.toLocaleString()}`} color={colors.success} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Receipts</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {payments
                .filter((p) => p.status === 'paid' && (p.payeeType ?? 'customer') === 'customer')
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((p) => (
                  <View key={p.id} style={styles.paymentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.paymentTitle, { color: colors.text }]} numberOfLines={1}>{p.receiptNo ?? p.id} Â· {p.customer}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>{p.date}{p.paymentMethod ? ` Â· ${p.paymentMethod}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.paymentAmount, { color: colors.success }]}>Rs. {Number(p.amount).toLocaleString()}</Text>
                      <Text style={[styles.paymentSub, { color: colors.textMuted }]}>Paid</Text>
                    </View>
                  </View>
                ))}
              {payments.filter((p) => p.status === 'paid' && (p.payeeType ?? 'customer') === 'customer').length === 0 && (
                <EmptyState icon="receipt" title="No receipts" message="Paid payments generate receipts here." />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  tabScroll: { marginHorizontal: 16, marginTop: 12, flexGrow: 0 },
  tabContent: { paddingRight: 16, gap: 8 },
  tabChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  tabChipText: { fontSize: 13, fontWeight: '600' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingHorizontal: 4 },
  balanceCard: { margin: 16, padding: 20, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  balanceLabel: { fontSize: 14, marginBottom: 6 },
  balanceValue: { fontSize: 28, fontWeight: '800' },
  sectionTitle: { fontSize: 17, fontWeight: '700', marginHorizontal: 16, marginTop: 16, marginBottom: 10 },
  card: { marginHorizontal: 16, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E0DCD5' },
  paymentIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  paymentTitle: { fontSize: 14, fontWeight: '500' },
  paymentSub: { fontSize: 12, marginTop: 2 },
  paymentAmount: { fontSize: 14, fontWeight: '700' },
  emptyText: { textAlign: 'center', paddingVertical: 24 },
});

export default Finance;
