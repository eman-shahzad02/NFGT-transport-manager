import React, { useCallback, useEffect, useState } from 'react';
import { formatCurrency } from '../../utils/currency';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Modal, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../contexts/ThemeContext';
import { dataRepository } from '../../services/dataRepository';
import { CompanySettings, Invoice, Order, Payment } from '../../types/data';
import ScreenContainer from '../../components/ui/ScreenContainer';
import StatusBadge from '../../components/ui/StatusBadge';
import DataCard from '../../components/ui/DataCard';
import EmptyState from '../../components/ui/EmptyState';
import LoadingState from '../../components/ui/LoadingState';
import PrimaryButton from '../../components/ui/PrimaryButton';
import Icon from '../../components/Icon';
import FormInput from '../../components/forms/FormInput';
import { LOCALE } from '../../constants/locale';
import {
  buildTaxInvoiceDraft,
  invoiceDocumentTitle,
  invoiceVatBreakdown,
  vatRateLabel,
} from '../../services/invoiceService';

const FILTERS = ['All', 'pending', 'paid', 'overdue', 'draft'] as const;
const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Cheque', 'Card', 'Online'];

const emptyCreate = { orderId: '', amount: '', dueDate: '', notes: '' };
const emptyPay = { amount: '', date: '', method: 'Cash', reference: '', notes: '' };
const emptyEdit = { amount: '', dueDate: '', notes: '' };

const Invoices: React.FC = () => {
  const { colors } = useTheme();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [payForm, setPayForm] = useState(emptyPay);
  const [editForm, setEditForm] = useState(emptyEdit);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [i, p, o, c] = await Promise.all([
        dataRepository.getInvoices(),
        dataRepository.getPayments(),
        dataRepository.getOrders(),
        dataRepository.getCompanySettings(),
      ]);
      setInvoices(i);
      setPayments(p);
      setOrders(o);
      setCompany(c);
    } catch (e) {
      console.error('Error loading invoices:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = filter === 'All' ? invoices : invoices.filter((i) => i.status === filter);
  const total = filtered.reduce((sum, i) => sum + Number(i.amount || 0), 0);

  /** Payments already settled (status paid) against the invoice's order. */
  const settledFor = (inv: Invoice): number =>
    payments
      .filter((p) => p.orderId === inv.orderId && p.status === 'paid')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const outstandingFor = (inv: Invoice): number =>
    Math.max(Number(inv.amount || 0) - settledFor(inv), 0);

  /**
   * VAT breakdown for any invoice — including records created before tax
   * snapshots existed, which are back-computed from `amount`.
   */
  const defaultVatPercent = Number(company?.taxPercent ?? LOCALE.vatPercent);
  const vatBreakdown = (inv: Invoice) => invoiceVatBreakdown(inv, defaultVatPercent);
  const selectedVat = selected ? vatBreakdown(selected) : null;

  /** Orders that do not have an invoice yet (prevents duplicate invoice generation). */
  const invoiceableOrders = orders.filter(
    (o) => o.status !== 'cancelled' && !invoices.some((i) => i.orderId === o.id)
  );

  const openDetails = (inv: Invoice) => {
    setSelected(inv);
    setShowDetails(true);
  };

  const openPay = (inv: Invoice) => {
    setSelected(inv);
    setPayForm({ ...emptyPay, amount: String(outstandingFor(inv)), date: new Date().toISOString().slice(0, 10) });
    setShowPay(true);
  };

  const openEdit = (inv: Invoice) => {
    setSelected(inv);
    setEditForm({ amount: String(inv.amount), dueDate: inv.dueDate, notes: inv.notes ?? '' });
    setShowEdit(true);
  };

  const defaultDueDate = (): string => {
    const days = company?.paymentTermsDays ?? 15;
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  };

  const validateMoney = (raw: string): number | null => {
    const n = Number(raw);
    if (!raw || !isFinite(n) || n <= 0) return null;
    return n;
  };

  const handleCreate = async () => {
    const amount = validateMoney(createForm.amount);
    if (!amount) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    const orderId = createForm.orderId.trim();
    if (!orderId) {
      Alert.alert('Missing order', 'Enter the related order ID.');
      return;
    }
    if (invoices.some((i) => i.orderId === orderId)) {
      Alert.alert('Duplicate invoice', `Order ${orderId} already has an invoice.`);
      return;
    }
    const order = orders.find((o) => o.id === orderId);
    setSaving(true);
    try {
      // VAT rate, seller/buyer TRN and the subtotal → VAT → total breakdown are
      // filled in by the invoice service so every invoice is a tax document.
      await dataRepository.addInvoice(
        await buildTaxInvoiceDraft({
          orderId,
          customerId: order?.customerId,
          customerName: order?.customer ?? 'Walk-in',
          amount,
          dueDate: createForm.dueDate || defaultDueDate(),
          notes: createForm.notes.trim() || undefined,
        })
      );
      setShowCreate(false);
      setCreateForm(emptyCreate);
      await load();
      Alert.alert('Invoice created', `Invoice for order ${orderId} has been added.`);
    } catch (e) {
      console.error('Error creating invoice:', e);
      Alert.alert('Error', 'Could not create the invoice. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!selected) return;
    const amount = validateMoney(editForm.amount);
    if (!amount) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    if (!editForm.dueDate) {
      Alert.alert('Missing due date', 'Enter a due date.');
      return;
    }
    setSaving(true);
    try {
      await dataRepository.updateInvoice(selected.id, {
        amount,
        dueDate: editForm.dueDate,
        notes: editForm.notes.trim() || undefined,
      });
      setShowEdit(false);
      await load();
      Alert.alert('Invoice updated', `${selected.id} has been updated.`);
    } catch (e) {
      console.error('Error updating invoice:', e);
      Alert.alert('Error', 'Could not update the invoice. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (inv: Invoice, status: Invoice['status']) => {
    try {
      await dataRepository.updateInvoice(inv.id, { status });
      await load();
    } catch (e) {
      console.error('Error updating invoice status:', e);
      Alert.alert('Error', 'Could not update the invoice status.');
    }
  };

  /** Records a settled payment and keeps invoice + order + finance consistent. */
  const handleRecordPayment = async () => {
    if (!selected) return;
    const amount = validateMoney(payForm.amount);
    if (!amount) {
      Alert.alert('Invalid amount', 'Enter a payment amount greater than zero.');
      return;
    }
    if (!payForm.date) {
      Alert.alert('Missing date', 'Enter the payment date.');
      return;
    }
    setSaving(true);
    try {
      await dataRepository.addPayment({
        customer: selected.customerName,
        orderId: selected.orderId,
        customerId: selected.customerId || undefined,
        amount,
        method: payForm.method,
        status: 'paid',
        date: payForm.date,
        reference: payForm.reference.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });
      await dataRepository.updateInvoice(selected.id, { status: 'paid' });
      setShowPay(false);
      setShowDetails(false);
      await load();
      Alert.alert('Payment recorded', `${formatCurrency(amount)} recorded against ${selected.id}.`);
    } catch (e) {
      console.error('Error recording payment:', e);
      Alert.alert('Error', 'Could not record the payment. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item }: { item: Invoice }) => {
    const settled = settledFor(item);
    const outstanding = Math.max(Number(item.amount || 0) - settled, 0);
    return (
      <DataCard
        title={item.id}
        subtitle={`${item.customerName} • due ${item.dueDate}`}
        onPress={() => openDetails(item)}
      >
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Amount:</Text>
          <Text style={[styles.amount, { color: colors.primary }]}>{formatCurrency(Number(item.amount))}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Net of VAT:</Text>
          <Text style={[styles.value, { color: colors.text }]}>
            {formatCurrency(vatBreakdown(item).subtotal, { withDecimals: true })}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {vatRateLabel(vatBreakdown(item).vatPercent)}:
          </Text>
          <Text style={[styles.value, { color: colors.text }]}>
            {formatCurrency(vatBreakdown(item).vatAmount, { withDecimals: true })}
          </Text>
        </View>
        {settled > 0 && (
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Settled:</Text>
            <Text style={[styles.value, { color: colors.success }]}>{formatCurrency(settled)}</Text>
          </View>
        )}
        {outstanding > 0 && item.status !== 'draft' && (
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Outstanding:</Text>
            <Text style={[styles.value, { color: colors.error }]}>{formatCurrency(outstanding)}</Text>
          </View>
        )}
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Status:</Text>
          <StatusBadge status={item.status} />
        </View>
        <View style={styles.actions}>
          {item.status !== 'paid' && (
            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: `${colors.success}20` }]} onPress={() => openPay(item)}>
              <Text style={[styles.chipBtnText, { color: colors.success }]}>Record Payment</Text>
            </TouchableOpacity>
          )}
          {item.status === 'draft' && (
            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: `${colors.primary}20` }]} onPress={() => handleStatus(item, 'pending')}>
              <Text style={[styles.chipBtnText, { color: colors.primary }]}>Finalize</Text>
            </TouchableOpacity>
          )}
          {item.status !== 'paid' && item.status !== 'draft' && (
            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: `${colors.primary}15` }]} onPress={() => openEdit(item)}>
              <Text style={[styles.chipBtnText, { color: colors.primary }]}>Edit</Text>
            </TouchableOpacity>
          )}
          {item.status !== 'paid' && item.status !== 'overdue' && (
            <TouchableOpacity style={[styles.chipBtn, { backgroundColor: `${colors.warning}20` }]} onPress={() => handleStatus(item, 'overdue')}>
              <Text style={[styles.chipBtnText, { color: colors.warning }]}>Mark Overdue</Text>
            </TouchableOpacity>
          )}
        </View>
      </DataCard>
    );
  };

  return (
    <ScreenContainer scrollable={false}>
      <View style={styles.toolbar}>
        <Text style={[styles.toolbarTitle, { color: colors.text }]}>Invoices</Text>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => {
            setCreateForm({ ...emptyCreate, dueDate: defaultDueDate() });
            setShowCreate(true);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.chip, { borderColor: colors.border }, filter === f && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.chipText, { color: filter === f ? '#FFFFFF' : colors.text }]}>
              {f === 'All' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total incl. VAT ({filtered.length})</Text>
        <Text style={[styles.summaryValue, { color: colors.primary }]}>{formatCurrency(total)}</Text>
      </View>
      {loading ? (
        <LoadingState message="Loading invoices..." />
      ) : filtered.length === 0 ? (
        <EmptyState icon="receipt" title="No invoices" message="Invoices generated from completed orders or created manually will appear here." />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
      {/* Invoice Details */}
      <Modal visible={showDetails} transparent animationType="slide" onRequestClose={() => setShowDetails(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {selected && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{selected.id}</Text>
                {selectedVat && (
                  <Text
                    style={[
                      styles.taxInvoiceTag,
                      { color: selectedVat.isTaxInvoice ? colors.success : colors.textSecondary },
                    ]}
                  >
                    {invoiceDocumentTitle(selectedVat)}
                  </Text>
                )}
                <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Customer:</Text>
                    <Text style={[styles.value, { color: colors.text }]}>{selected.customerName}</Text>
                  </View>
                  {selectedVat && (
                    <>
                      <View style={styles.detailRow}>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>Seller TRN:</Text>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {selectedVat.sellerTrn ?? 'Not configured'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>Buyer TRN:</Text>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {selectedVat.buyerTrn ?? '—'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>Subtotal (net):</Text>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {formatCurrency(selectedVat.subtotal, { withDecimals: true })}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>
                          {vatRateLabel(selectedVat.vatPercent)}:
                        </Text>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {formatCurrency(selectedVat.vatAmount, { withDecimals: true })}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>Total incl. VAT:</Text>
                        <Text style={[styles.value, { color: colors.primary }]}>
                          {formatCurrency(selectedVat.totalAmount, { withDecimals: true })}
                        </Text>
                      </View>
                    </>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Order:</Text>
                    <Text style={[styles.value, { color: colors.text }]}>{selected.orderId || '—'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Amount:</Text>
                    <Text style={[styles.value, { color: colors.text }]}>{formatCurrency(Number(selected.amount))}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Settled:</Text>
                    <Text style={[styles.value, { color: colors.success }]}>{formatCurrency(settledFor(selected))}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Outstanding:</Text>
                    <Text style={[styles.value, { color: colors.error }]}>{formatCurrency(outstandingFor(selected))}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Created:</Text>
                    <Text style={[styles.value, { color: colors.text }]}>{selected.createdAt}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Due:</Text>
                    <Text style={[styles.value, { color: colors.text }]}>{selected.dueDate}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Status:</Text>
                    <StatusBadge status={selected.status} />
                  </View>
                  {selected.notes ? (
                    <View style={styles.detailRow}>
                      <Text style={[styles.label, { color: colors.textSecondary }]}>Notes:</Text>
                      <Text style={[styles.value, { color: colors.text }]}>{selected.notes}</Text>
                    </View>
                  ) : null}
                  <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 16 }]}>Payment History</Text>
                  {payments.filter((p) => p.orderId === selected.orderId).length === 0 ? (
                    <Text style={[styles.historyEmpty, { color: colors.textMuted }]}>No payments recorded yet.</Text>
                  ) : (
                    payments
                      .filter((p) => p.orderId === selected.orderId)
                      .map((p) => (
                        <View key={p.id} style={[styles.historyRow, { borderColor: colors.border }]}>
                          <View style={styles.historyLeft}>
                            <Text style={[styles.historyDate, { color: colors.text }]}>
                              {p.date} · {p.method}
                            </Text>
                            {p.reference ? <Text style={[styles.historyRef, { color: colors.textMuted }]}>Ref: {p.reference}</Text> : null}
                          </View>
                          <Text style={[styles.historyAmt, { color: colors.success }]}>{formatCurrency(Number(p.amount))}</Text>
                        </View>
                      ))
                  )}

      {/* Create Invoice */}
      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>New Invoice</Text>
            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <FormInput label="Related Order ID *" value={createForm.orderId} onChangeText={(t) => setCreateForm({ ...createForm, orderId: t })} placeholder="e.g. ORD-001" autoCapitalize="characters" />
              {invoiceableOrders.length > 0 && (
                <View style={styles.suggestWrap}>
                  <Text style={[styles.suggestLabel, { color: colors.textMuted }]}>Orders without an invoice:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestRow}>
                    {invoiceableOrders.slice(0, 10).map((o) => (
                      <TouchableOpacity
                        key={o.id}
                        style={[styles.suggestChip, { borderColor: colors.border }]}
                        onPress={() => setCreateForm({ ...createForm, orderId: o.id, amount: String(Number(o.amount)) })}
                      >
                        <Text style={[styles.suggestText, { color: colors.primary }]}>{o.id}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
              <FormInput label={`Amount (${LOCALE.currencyCode}) *`} value={createForm.amount} onChangeText={(t) => setCreateForm({ ...createForm, amount: t })} placeholder="0" keyboardType="decimal-pad" />
              <FormInput label="Due Date (YYYY-MM-DD)" value={createForm.dueDate} onChangeText={(t) => setCreateForm({ ...createForm, dueDate: t })} placeholder={defaultDueDate()} />
              <FormInput label="Notes" value={createForm.notes} onChangeText={(t) => setCreateForm({ ...createForm, notes: t })} placeholder="Optional notes" multiline />
            </ScrollView>
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowCreate(false)}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton title="Create" onPress={handleCreate} loading={saving} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Record Payment */}
      <Modal visible={showPay} transparent animationType="slide" onRequestClose={() => setShowPay(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {selected && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Record Payment</Text>
                <Text style={[styles.paySubtitle, { color: colors.textSecondary }]}>
                  {selected.id} · {selected.customerName} · Outstanding {formatCurrency(outstandingFor(selected))}
                </Text>
                <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  <FormInput label={`Amount (${LOCALE.currencyCode}) *`} value={payForm.amount} onChangeText={(t) => setPayForm({ ...payForm, amount: t })} keyboardType="decimal-pad" placeholder="0" />
                  <FormInput label="Payment Date (YYYY-MM-DD) *" value={payForm.date} onChangeText={(t) => setPayForm({ ...payForm, date: t })} placeholder="YYYY-MM-DD" />
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>Payment Method</Text>
                  <View style={styles.methodRow}>
                    {PAYMENT_METHODS.map((m) => (
                      <TouchableOpacity
                        key={m}
                        style={[styles.methodChip, { borderColor: colors.border }, payForm.method === m && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                        onPress={() => setPayForm({ ...payForm, method: m })}
                      >
                        <Text style={[styles.methodText, { color: payForm.method === m ? '#FFFFFF' : colors.text }]}>{m}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <FormInput label="Transaction Reference" value={payForm.reference} onChangeText={(t) => setPayForm({ ...payForm, reference: t })} placeholder="e.g. TRX-88901" />
                  <FormInput label="Notes" value={payForm.notes} onChangeText={(t) => setPayForm({ ...payForm, notes: t })} placeholder="Optional notes" multiline />
                </ScrollView>
                <View style={styles.modalActions}>
                  <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowPay(false)}>
                    <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                  </TouchableOpacity>
                  <PrimaryButton title="Save Payment" onPress={handleRecordPayment} loading={saving} />
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {/* Edit Invoice */}
      <Modal visible={showEdit} transparent animationType="slide" onRequestClose={() => setShowEdit(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {selected && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Edit {selected.id}</Text>
                <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  <FormInput label={`Amount (${LOCALE.currencyCode}) *`} value={editForm.amount} onChangeText={(t) => setEditForm({ ...editForm, amount: t })} keyboardType="decimal-pad" placeholder="0" />
                  <FormInput label="Due Date (YYYY-MM-DD) *" value={editForm.dueDate} onChangeText={(t) => setEditForm({ ...editForm, dueDate: t })} placeholder="YYYY-MM-DD" />
                  <FormInput label="Notes" value={editForm.notes} onChangeText={(t) => setEditForm({ ...editForm, notes: t })} placeholder="Optional notes" multiline />
                </ScrollView>
                <View style={styles.modalActions}>
                  <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowEdit(false)}>
                    <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                  </TouchableOpacity>
                  <PrimaryButton title="Save" onPress={handleEdit} loading={saving} />
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>


                </ScrollView>
                {selected.status !== 'paid' && (
                  <PrimaryButton title="Record Payment" onPress={() => openPay(selected)} style={{ marginTop: 12 }} />
                )}
              </>
            )}
            <TouchableOpacity style={[styles.closeBtn, { backgroundColor: colors.background }]} onPress={() => setShowDetails(false)}>
              <Text style={[styles.closeText, { color: colors.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 },
  toolbarTitle: { fontSize: 20, fontWeight: '700' },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  filterScroll: { marginTop: 8 },
  filterContent: { paddingHorizontal: 16, paddingRight: 24, gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  summary: { marginHorizontal: 16, marginTop: 8, padding: 14, borderRadius: 14, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  label: { fontSize: 13, flex: 1 },
  value: { fontSize: 14, flex: 2, textAlign: 'right', fontWeight: '500' },
  amount: { fontSize: 15, flex: 2, textAlign: 'right', fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chipBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  chipBtnText: { fontSize: 12, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '90%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', marginBottom: 12 },
  taxInvoiceTag: { fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: -8, marginBottom: 10 },
  modalScroll: { marginBottom: 12 },
  paySubtitle: { fontSize: 13, marginBottom: 12 },
  fieldLabel: { fontSize: 14, fontWeight: '500', marginBottom: 8 },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  methodChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1 },
  methodText: { fontSize: 13, fontWeight: '600' },
  suggestWrap: { marginBottom: 14 },
  suggestLabel: { fontSize: 12, marginBottom: 6 },
  suggestRow: { gap: 8 },
  suggestChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1 },
  suggestText: { fontSize: 12, fontWeight: '600' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  itemsSection: { marginTop: 12, borderTopWidth: 1, borderTopColor: '#E0DCD5', paddingTop: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 10 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  itemDesc: { fontSize: 13, flex: 3, paddingRight: 8 },
  itemAmt: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  historyEmpty: { fontSize: 13 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8 },
  historyLeft: { flex: 1, marginRight: 8 },
  historyDate: { fontSize: 13, fontWeight: '500' },
  historyRef: { fontSize: 11, marginTop: 2 },
  historyAmt: { fontSize: 13, fontWeight: '700' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  cancelBtn: { borderWidth: 1, backgroundColor: 'transparent' },
  modalBtnText: { fontSize: 15, fontWeight: '600' },
  closeBtn: { padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 16 },
  closeText: { fontSize: 15, fontWeight: '600' },
});

export default Invoices;

